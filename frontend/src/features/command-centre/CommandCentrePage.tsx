import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Brain,
  CheckCircle2,
  Cpu,
  Flame,
  Gauge,
  Map as MapIcon,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldAlert,
  Square,
  Wifi,
} from 'lucide-react';

type CommandTab = 'overview' | 'map' | 'sim-lab' | 'quality' | 'ml-health' | 'benchmarks';

interface ScenarioItem {
  scenario_id: string;
  name: string;
  description: string;
  seed: number;
  duration_mins: number;
  n_restaurants: number;
  n_riders: number;
  arrival_rate_per_min: number;
}

interface DesRunSummary {
  run_id: string;
  scenario_id: string;
  strategy: string;
  seed: number;
  metrics: Record<string, unknown>;
  result_checksum: string;
  created_at?: string;
}

interface ReplayEvent {
  seq: number;
  ts_mins: number;
  event_type: string;
  order_id?: string | null;
  rider_id?: string | null;
  restaurant_id?: string | null;
  lat?: number | null;
  lon?: number | null;
}

const STRATEGIES = [
  'BASELINE_A_FIRST_AVAILABLE',
  'BASELINE_B_NEAREST',
  'STRATEGY_C_HUNGARIAN',
  'STRATEGY_D_BATCHING',
  'STRATEGY_E_QUALITY_KOT',
  'STRATEGY_F_INTEGRATED_ML',
  'STRATEGY_G_ADAPTIVE',
] as const;

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ||
  (typeof window !== 'undefined' && window.location.port === '8080'
    ? window.location.origin
    : 'http://localhost:8000');

const WS_BASE = API_BASE.replace(/^http/, 'ws');

export function CommandCentrePage() {
  const [activeTab, setActiveTab] = useState<CommandTab>('overview');
  const [health, setHealth] = useState<Record<string, unknown> | null>(null);
  const [scenarios, setScenarios] = useState<ScenarioItem[]>([]);
  const [runs, setRuns] = useState<DesRunSummary[]>([]);
  const [mlComparison, setMlComparison] = useState<Record<string, unknown> | null>(null);
  const [qualityProfiles, setQualityProfiles] = useState<Array<Record<string, unknown>>>([]);
  const [benchmarkData, setBenchmarkData] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Phase 11B Session Authentication state (no embedded credentials)
  const [authToken, setAuthToken] = useState<string | null>(() => sessionStorage.getItem('zf_access_token'));
  const [refreshToken, setRefreshToken] = useState<string | null>(() => sessionStorage.getItem('zf_refresh_token'));
  const [authUser, setAuthUser] = useState<{ email: string; role: string } | null>(() => {
    const raw = sessionStorage.getItem('zf_auth_user');
    return raw ? (JSON.parse(raw) as { email: string; role: string }) : null;
  });
  const [showLogin, setShowLogin] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  // Live WebSocket state
  const [wsConnected, setWsConnected] = useState(false);
  const [wsMessages, setWsMessages] = useState<Array<{ id: string; type: string; summary: string }>>([]);
  const [liveSimOrders, setLiveSimOrders] = useState<Array<Record<string, unknown>>>([]);
  const wsSeenRef = useRef<Set<string>>(new Set());

  // Simulation Lab & Background Lifecycle state
  const [selScenario, setSelScenario] = useState('weekday_lunch');
  const [selStrategy, setSelStrategy] = useState<string>('STRATEGY_G_ADAPTIVE');
  const [selSeed, setSelSeed] = useState(301);
  const [selDuration, setSelDuration] = useState(60);
  const [selSpeed, setSelSpeed] = useState(5.0);
  const [simRunning, setSimRunning] = useState(false);
  const [activeBgRunId, setActiveBgRunId] = useState<string | null>(null);
  const [activeBgStatus, setActiveBgStatus] = useState<Record<string, unknown> | null>(null);
  const [lastRun, setLastRun] = useState<Record<string, unknown> | null>(null);
  const [compareData, setCompareData] = useState<Record<string, unknown> | null>(null);

  // Full Paginated Replay & Playback state
  const [replayEvents, setReplayEvents] = useState<ReplayEvent[]>([]);
  const [replayTotal, setReplayTotal] = useState(0);
  const [replayStep, setReplayStep] = useState(0);
  const [replayPlaying, setReplayPlaying] = useState(false);
  const [replayFilter, setReplayFilter] = useState<string>('ALL');

  // ML Predictor state
  const [mlDistKm, setMlDistKm] = useState(3.2);
  const [mlPrepMins, setMlPrepMins] = useState(11);
  const [mlCategory, setMlCategory] = useState('PIZZA');
  const [mlPred, setMlPred] = useState<Record<string, unknown> | null>(null);

  const authFetch = useCallback(
    async (url: string, init: RequestInit = {}): Promise<Response> => {
      const headers = new Headers(init.headers);
      if (authToken) headers.set('Authorization', `Bearer ${authToken}`);
      let res = await fetch(url, { ...init, headers });
      if (res.status === 401 && refreshToken) {
        const rRes = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
        if (rRes.ok) {
          const rj = (await rRes.json()) as { access_token: string; refresh_token: string; user: { email: string; role: string } };
          setAuthToken(rj.access_token);
          setRefreshToken(rj.refresh_token);
          setAuthUser(rj.user);
          sessionStorage.setItem('zf_access_token', rj.access_token);
          sessionStorage.setItem('zf_refresh_token', rj.refresh_token);
          sessionStorage.setItem('zf_auth_user', JSON.stringify(rj.user));
          headers.set('Authorization', `Bearer ${rj.access_token}`);
          res = await fetch(url, { ...init, headers });
        }
      }
      return res;
    },
    [authToken, refreshToken],
  );

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      if (!res.ok) {
        setAuthError('Invalid credentials');
        return;
      }
      const data = (await res.json()) as { access_token: string; refresh_token: string; user: { email: string; role: string } };
      setAuthToken(data.access_token);
      setRefreshToken(data.refresh_token);
      setAuthUser(data.user);
      sessionStorage.setItem('zf_access_token', data.access_token);
      sessionStorage.setItem('zf_refresh_token', data.refresh_token);
      sessionStorage.setItem('zf_auth_user', JSON.stringify(data.user));
      setLoginPassword('');
      setShowLogin(false);
    } catch {
      setAuthError('Authentication service unreachable');
    }
  };

  const handleLogout = async () => {
    try {
      await authFetch(`${API_BASE}/auth/logout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
    } catch {
      // ignore network error on logout
    }
    setAuthToken(null);
    setRefreshToken(null);
    setAuthUser(null);
    sessionStorage.removeItem('zf_access_token');
    sessionStorage.removeItem('zf_refresh_token');
    sessionStorage.removeItem('zf_auth_user');
  };

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [hRes, sRes, rRes, mRes, qRes, bRes] = await Promise.all([
        authFetch(`${API_BASE}/des/health`),
        authFetch(`${API_BASE}/des/scenarios`),
        authFetch(`${API_BASE}/des/runs?limit=15`),
        authFetch(`${API_BASE}/ml/models/comparison`),
        authFetch(`${API_BASE}/quality/profiles`),
        authFetch(`${API_BASE}/des/benchmarks`),
      ]);
      if (hRes.ok) setHealth(await hRes.json());
      if (sRes.ok) {
        const sj = await sRes.json();
        setScenarios(sj.scenarios || []);
      }
      if (rRes.ok) {
        const rj = await rRes.json();
        setRuns(rj.runs || []);
      }
      if (mRes.ok) setMlComparison(await mRes.json());
      if (qRes.ok) {
        const qj = await qRes.json();
        setQualityProfiles(qj.profiles || []);
      }
      if (bRes.ok) {
        const bj = await bRes.json();
        if (bj.available && bj.summary) setBenchmarkData(bj.summary as Record<string, unknown>);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to connect to ZestFlow backend');
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    void loadDashboardData();
  }, [loadDashboardData]);

  // Genuine WebSocket subscription to /ws/simulation with deduplication & bounded buffer
  useEffect(() => {
    let ws: WebSocket | null = null;
    let alive = true;
    try {
      const wsUrl = authToken ? `${WS_BASE}/ws/simulation?token=${encodeURIComponent(authToken)}` : `${WS_BASE}/ws/simulation`;
      ws = new WebSocket(wsUrl);
      ws.onopen = () => {
        if (alive) setWsConnected(true);
      };
      ws.onclose = () => {
        if (alive) setWsConnected(false);
      };
      ws.onmessage = (ev) => {
        if (!alive) return;
        try {
          const data = JSON.parse(String(ev.data)) as Record<string, unknown>;
          if (Array.isArray(data.orders)) {
            setLiveSimOrders(data.orders as Array<Record<string, unknown>>);
          }
          const mType = String(data.type || 'snapshot');
          if (!mType.startsWith('des_')) return;
          const sig = `${mType}:${String(data.run_id || '')}:${String(data.events_processed || '')}:${String(data.lifecycle_state || '')}`;
          if (wsSeenRef.current.has(sig)) return;
          wsSeenRef.current.add(sig);
          if (data.run_id && data.run_id === activeBgRunId) {
            setActiveBgStatus(data);
            if (mType === 'des_simulation_completed') {
              void loadDashboardData();
            }
          }
          setWsMessages((prev) => [
            { id: sig, type: mType, summary: `run=${String(data.run_id || '-')} clock=${String(data.clock_mins ?? '-')}m state=${String(data.lifecycle_state ?? mType)}` },
            ...prev.slice(0, 49),
          ]);
        } catch {
          // ignore malformed non-JSON messages
        }
      };
    } catch {
      setWsConnected(false);
    }
    return () => {
      alive = false;
      ws?.close();
    };
  }, [activeBgRunId, loadDashboardData]);

  // Full paginated replay retrieval (fetches all pages, not capped at 500)
  const loadFullReplay = useCallback(async (runId: string) => {
    const allEvents: ReplayEvent[] = [];
    let offset = 0;
    const limit = 500;
    let total = 0;
    while (offset < 25_000) {
      const rep = await fetch(`${API_BASE}/des/runs/${runId}/replay?offset=${offset}&limit=${limit}`);
      if (!rep.ok) break;
      const rj = await rep.json();
      const pageEvents = (rj.events || []) as ReplayEvent[];
      total = Number(rj.total_events ?? pageEvents.length);
      allEvents.push(...pageEvents);
      if (!rj.has_more || pageEvents.length === 0) break;
      offset += pageEvents.length;
    }
    setReplayEvents(allEvents);
    setReplayTotal(total || allEvents.length);
    setReplayStep(Math.min(25, allEvents.length));
  }, []);

  useEffect(() => {
    if (!replayPlaying) return;
    const timer = window.setInterval(() => {
      setReplayStep((s) => {
        if (s >= replayEvents.length) {
          setReplayPlaying(false);
          return s;
        }
        return s + 1;
      });
    }, 150);
    return () => window.clearInterval(timer);
  }, [replayPlaying, replayEvents.length]);

  const handleRunSimulation = async () => {
    setSimRunning(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`${API_BASE}/des/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenario_id: selScenario,
          strategy: selStrategy,
          seed: selSeed,
          duration_mins: selDuration,
          speed_multiplier: selSpeed,
          persist: true,
        }),
      });
      if (!res.ok) throw new Error(`Simulation failed (${res.status})`);
      const data = await res.json();
      setLastRun(data);
      if (data.persisted && data.run_id) {
        await loadFullReplay(String(data.run_id));
      }
      void loadDashboardData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Simulation execution error');
    } finally {
      setSimRunning(false);
    }
  };

  const handleStartBackground = async () => {
    setErrorMsg(null);
    try {
      const res = await fetch(`${API_BASE}/des/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenario_id: selScenario,
          strategy: selStrategy,
          seed: selSeed,
          duration_mins: selDuration,
          speed_multiplier: selSpeed,
          persist: true,
        }),
      });
      if (!res.ok) throw new Error(`Background start failed (${res.status})`);
      const data = await res.json();
      setActiveBgRunId(String(data.run_id));
      setActiveBgStatus(data.status as Record<string, unknown>);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Background start error');
    }
  };

  const handleLifecycleAction = async (action: 'pause' | 'resume' | 'stop' | 'cancel') => {
    if (!activeBgRunId) return;
    try {
      const res = await fetch(`${API_BASE}/des/runs/${activeBgRunId}/${action}`, { method: 'POST' });
      if (res.ok) {
        setActiveBgStatus(await res.json());
        if (action === 'cancel' || action === 'stop') setActiveBgRunId(null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : `Lifecycle ${action} failed`);
    }
  };

  const handleCompareStrategies = async () => {
    setSimRunning(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`${API_BASE}/des/compare`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenario_id: selScenario,
          strategies: [...STRATEGIES],
          seeds: [selSeed, selSeed + 1, selSeed + 2],
        }),
      });
      if (!res.ok) throw new Error(`Comparison failed (${res.status})`);
      setCompareData(await res.json());
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Comparison error');
    } finally {
      setSimRunning(false);
    }
  };

  const handlePredictEta = async () => {
    setErrorMsg(null);
    try {
      const res = await fetch(`${API_BASE}/ml/predict-eta`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order_id: 'CMD-PREVIEW',
          mode: 'AUTO',
          road_distance_km: mlDistKm,
          estimated_prep_mins: mlPrepMins,
          baseline_routing_eta_mins: Number(((mlDistKm / 22) * 60).toFixed(2)),
          food_category: mlCategory,
          persist: false,
        }),
      });
      if (!res.ok) throw new Error(`ML prediction failed (${res.status})`);
      setMlPred(await res.json());
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ML prediction error');
    }
  };

  const activeMetrics = (lastRun?.metrics as Record<string, unknown> | undefined) ?? runs[0]?.metrics;
  const visibleEvents = useMemo(() => {
    const slice = replayEvents.slice(0, replayStep);
    if (replayFilter === 'ALL') return slice;
    return slice.filter((e) => e.event_type === replayFilter);
  }, [replayEvents, replayStep, replayFilter]);

  const etaModels = (mlComparison?.eta_regression as Record<string, Record<string, unknown>> | undefined) ?? {};
  const mlHealth = (health?.ml as Record<string, unknown> | undefined) ?? {};

  return (
    <section
      aria-label="ZestFlow 3.0 Fleet Command Centre"
      className="min-h-[82vh] rounded-2xl border border-slate-800 bg-[#0B1120] text-slate-100 shadow-2xl"
    >
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-6 py-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-2.5 w-2.5 rounded-full bg-cyan-400" aria-hidden="true" />
            <h1 className="text-lg font-semibold tracking-tight text-white">
              ZestFlow 3.0 Fleet Command Centre
            </h1>
            <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300 border border-amber-500/30">
              SYNTHETIC SIMULATION &amp; TELEMETRY
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Discrete-Event Logistics Digital Twin • PostgreSQL 16.4 + PostGIS 3.4.3 • Adaptive Dispatch &amp; ML ETA
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium border ${
              wsConnected
                ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300'
                : 'border-slate-700 bg-slate-900 text-slate-400'
            }`}
          >
            <Wifi className="h-3 w-3" />
            WS: {wsConnected ? 'Live' : 'Offline'}
          </span>
          <span
            className={`rounded-md px-2.5 py-1 text-xs font-medium border ${
              health?.postgres_connected
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
            }`}
          >
            DB: {health?.postgres_connected ? 'PostgreSQL Connected' : String(health?.database_backend || 'Checking')}
          </span>
          <button
            type="button"
            onClick={() => void loadDashboardData()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-400"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {authUser ? (
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20"
            >
              {authUser.role} • Logout
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowLogin((v) => !v)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              Sign In
            </button>
          )}
        </div>
      </header>

      {showLogin && (
        <form onSubmit={(e) => void handleLoginSubmit(e)} className="border-b border-slate-800 bg-slate-900/90 px-6 py-3 flex flex-wrap items-center gap-3">
          <input type="email" required placeholder="Operator email" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} className="rounded border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-100" />
          <input type="password" required placeholder="Password" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} className="rounded border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-100" />
          <button type="submit" className="rounded bg-cyan-500 px-3 py-1 text-xs font-semibold text-slate-950 hover:bg-cyan-400">Login</button>
          {authError && <span className="text-xs text-rose-400">{authError}</span>}
        </form>
      )}

      <nav aria-label="Command Centre Sections" className="flex flex-wrap gap-1 border-b border-slate-800 bg-slate-900/50 px-6 py-2">
        {(
          [
            ['overview', 'Operations Overview', Gauge],
            ['map', 'Fleet Map & Replay', MapIcon],
            ['sim-lab', 'Simulation Lab', Play],
            ['quality', 'Food Quality & Profiles', Flame],
            ['ml-health', 'ML & System Health', Brain],
            ['benchmarks', 'Benchmarks', BarChart3],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-400 ${
              activeTab === id
                ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </nav>

      {errorMsg && (
        <div role="alert" className="mx-6 mt-4 flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="p-6">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                label="Eligible Completion Rate"
                value={activeMetrics ? `${(Number(activeMetrics.completion_rate_eligible ?? activeMetrics.completion_rate ?? 0) * 100).toFixed(1)}%` : '—'}
                sub={activeMetrics ? `Generated: ${(Number(activeMetrics.completion_rate_generated ?? 0) * 100).toFixed(1)}%` : 'Run simulation to populate'}
                accent="emerald"
              />
              <MetricCard
                label="Mean Delivery Duration"
                value={activeMetrics ? `${Number(activeMetrics.mean_delivery_mins ?? 0).toFixed(2)} m` : '—'}
                sub={activeMetrics ? `P95: ${Number(activeMetrics.p95_delivery_mins ?? 0).toFixed(2)} m` : 'Virtual clock metric'}
                accent="cyan"
              />
              <MetricCard
                label="On-Time & Quality"
                value={activeMetrics ? `${(Number(activeMetrics.on_time_rate ?? 0) * 100).toFixed(1)}%` : '—'}
                sub={activeMetrics ? `Est. Quality: ${Number(activeMetrics.mean_delivery_quality ?? 0).toFixed(3)}` : 'Proxy score (non-safety)'}
                accent="amber"
              />
              <MetricCard
                label="Fleet Distance / Order"
                value={activeMetrics ? `${Number(activeMetrics.distance_per_delivered_order_km ?? 0).toFixed(2)} km` : '—'}
                sub={activeMetrics ? `Total: ${Number(activeMetrics.total_distance_km ?? 0).toFixed(1)} km` : 'Simulated road circuity'}
                accent="cyan"
              />
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-200">
                <Activity className="h-4 w-4 text-emerald-400" />
                Live Operational Fleet Orders (Customer &amp; Simulation)
              </h2>
              {liveSimOrders.length === 0 ? (
                <p className="text-xs text-slate-400">No active live orders in the simulation engine yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead className="border-b border-slate-800 text-slate-400">
                      <tr>
                        <th className="py-2 pr-4">Order ID</th>
                        <th className="py-2 pr-4">Restaurant</th>
                        <th className="py-2 pr-4">Destination</th>
                        <th className="py-2 pr-4">Rider</th>
                        <th className="py-2 pr-4">Live ETA</th>
                        <th className="py-2">State</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {liveSimOrders.slice(0, 10).map((o) => (
                        <tr key={String(o.order_id)} className="hover:bg-slate-800/30">
                          <td className="py-2 pr-4 font-mono text-cyan-300">{String(o.order_id)}</td>
                          <td className="py-2 pr-4 text-slate-200">{String(o.restaurant || '-')}</td>
                          <td className="py-2 pr-4 text-slate-300">{String(o.location || '-')}</td>
                          <td className="py-2 pr-4 font-mono text-emerald-300">{String(o.rider_id || 'Pending')}</td>
                          <td className="py-2 pr-4 font-mono text-slate-200">
                            {o.live_eta_mins !== undefined ? `${Number(o.live_eta_mins).toFixed(1)}m` : '-'}
                          </td>
                          <td className="py-2 font-semibold text-amber-300">{String(o.state || '-')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-200">
                <Activity className="h-4 w-4 text-cyan-400" />
                Recent Persisted Simulation Runs (PostgreSQL) — Click a Run ID to Load Full Replay
              </h2>
              {runs.length === 0 ? (
                <p className="text-xs text-slate-400">No persisted runs found yet. Launch a run in Simulation Lab.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead className="border-b border-slate-800 text-slate-400">
                      <tr>
                        <th className="py-2 pr-4">Run ID</th>
                        <th className="py-2 pr-4">Scenario</th>
                        <th className="py-2 pr-4">Strategy</th>
                        <th className="py-2 pr-4">Delivered / Eligible</th>
                        <th className="py-2 pr-4">Mean ETA</th>
                        <th className="py-2 pr-4">Quality</th>
                        <th className="py-2">Wall Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {runs.slice(0, 8).map((r) => (
                        <tr key={r.run_id} className="hover:bg-slate-800/30">
                          <td className="py-2 pr-4 font-mono">
                            <button
                              type="button"
                              onClick={() => {
                                void loadFullReplay(r.run_id).then(() => setActiveTab('map'));
                              }}
                              className="text-cyan-300 underline hover:text-cyan-200"
                            >
                              {r.run_id}
                            </button>
                          </td>
                          <td className="py-2 pr-4">{r.scenario_id}</td>
                          <td className="py-2 pr-4 text-slate-300">{r.strategy}</td>
                          <td className="py-2 pr-4">
                            {String(r.metrics.orders_delivered ?? 0)} / {String(r.metrics.orders_eligible ?? r.metrics.orders_generated ?? 0)}
                          </td>
                          <td className="py-2 pr-4">{Number(r.metrics.mean_delivery_mins ?? 0).toFixed(2)} m</td>
                          <td className="py-2 pr-4">{Number(r.metrics.mean_delivery_quality ?? 0).toFixed(3)}</td>
                          <td className="py-2">{Number(r.metrics.wall_clock_ms ?? 0).toFixed(1)} ms</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'map' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-200">
                  Synthetic Campus Dispatch &amp; Full Event Replay
                </h2>
                <div className="flex items-center gap-2 text-xs">
                  <select
                    aria-label="Filter event type"
                    value={replayFilter}
                    onChange={(e) => setReplayFilter(e.target.value)}
                    className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs"
                  >
                    {['ALL', 'ORDER_ARRIVAL', 'PREP_COMPLETED', 'PICKUP_COMPLETED', 'DELIVERY_COMPLETED', 'ORDER_CANCELLED'].map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                  <span className="text-slate-400">
                    Loaded: {replayEvents.length} / {replayTotal}
                  </span>
                </div>
              </div>
              <svg viewBox="0 0 600 320" className="h-72 w-full rounded-lg border border-slate-800 bg-[#070B14]" role="img" aria-label="Synthetic fleet topology map">
                <g stroke="#1E293B" strokeWidth="1">
                  {[80, 160, 240].map((y) => <line key={y} x1="0" y1={y} x2="600" y2={y} />)}
                  {[120, 240, 360, 480].map((x) => <line key={x} x1={x} y1="0" x2={x} y2="320" />)}
                </g>
                {visibleEvents.slice(-30).map((ev, idx) => {
                  const hasCoord = typeof ev.lat === 'number' && typeof ev.lon === 'number';
                  const cx = hasCoord ? Math.max(20, Math.min(580, 300 + ((ev.lon! - 78.625) / 0.025) * 260)) : 70 + ((ev.seq * 47) % 470);
                  const cy = hasCoord ? Math.max(20, Math.min(300, 160 - ((ev.lat! - 17.515) / 0.025) * 140)) : 55 + ((ev.seq * 73) % 210);
                  const col = ev.event_type === 'DELIVERY_COMPLETED' ? '#34D399' : ev.event_type === 'PICKUP_COMPLETED' ? '#38BDF8' : ev.event_type === 'ORDER_CANCELLED' ? '#F87171' : '#FBBF24';
                  return <circle key={`${ev.seq}-${idx}`} cx={cx} cy={cy} r={hasCoord ? 5.5 : 4} fill={col} opacity="0.9" />;
                })}
              </svg>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setReplayPlaying((p) => !p)}
                  className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs hover:bg-slate-800"
                >
                  {replayPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {replayPlaying ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReplayPlaying(false);
                    setReplayStep(0);
                  }}
                  className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
                <input
                  id="replay-scrubber"
                  aria-label="Replay timeline scrubber"
                  type="range"
                  min={0}
                  max={Math.max(1, replayEvents.length)}
                  value={replayStep}
                  onChange={(e) => setReplayStep(Number(e.target.value))}
                  className="flex-1 accent-cyan-400"
                />
                <span className="text-xs tabular-nums text-cyan-300">{replayStep}</span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
              <h2 className="mb-3 text-sm font-semibold text-slate-200">Bounded Event Stream ({visibleEvents.length})</h2>
              <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1 text-xs">
                {visibleEvents.length === 0 ? (
                  <p className="text-slate-400">Run a simulation or click a Run ID in Overview to replay events.</p>
                ) : (
                  visibleEvents.slice(-30).reverse().map((ev) => (
                    <div key={ev.seq} className="flex items-center justify-between rounded border border-slate-800 bg-slate-950/70 px-2.5 py-1.5">
                      <span className="font-mono text-cyan-300">#{ev.seq} {ev.event_type}</span>
                      <span className="tabular-nums text-slate-400">{ev.ts_mins.toFixed(1)}m</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'sim-lab' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4 md:grid-cols-5">
              <div>
                <label htmlFor="des-scenario" className="block text-xs text-slate-400 mb-1">Scenario</label>
                <select
                  id="des-scenario"
                  value={selScenario}
                  onChange={(e) => setSelScenario(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
                >
                  {(scenarios.length > 0 ? scenarios : [{ scenario_id: 'weekday_lunch', name: 'Normal Weekday Lunch' }]).map((s) => (
                    <option key={s.scenario_id} value={s.scenario_id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="des-strategy" className="block text-xs text-slate-400 mb-1">Dispatch Strategy</label>
                <select
                  id="des-strategy"
                  value={selStrategy}
                  onChange={(e) => setSelStrategy(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
                >
                  {STRATEGIES.map((st) => <option key={st} value={st}>{st}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="des-seed" className="block text-xs text-slate-400 mb-1">Seed</label>
                <input
                  id="des-seed"
                  type="number"
                  value={selSeed}
                  onChange={(e) => setSelSeed(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="des-dur" className="block text-xs text-slate-400 mb-1">Duration (mins)</label>
                <input
                  id="des-dur"
                  type="number"
                  min={10}
                  max={240}
                  value={selDuration}
                  onChange={(e) => setSelDuration(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="des-speed" className="block text-xs text-slate-400 mb-1">Speed (x)</label>
                <input
                  id="des-speed"
                  type="number"
                  step={0.5}
                  min={0.5}
                  max={50}
                  value={selSpeed}
                  onChange={(e) => setSelSpeed(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
                />
              </div>

              <div className="md:col-span-5 flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={simRunning}
                  onClick={() => void handleRunSimulation()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5" />
                  {simRunning ? 'Running...' : 'Run & Persist Simulation'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleStartBackground()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                >
                  Start Live Lifecycle
                </button>
                {activeBgRunId && (
                  <>
                    <button type="button" onClick={() => void handleLifecycleAction('pause')} className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 px-3 py-2 text-xs text-amber-300"><Pause className="h-3.5 w-3.5" /> Pause</button>
                    <button type="button" onClick={() => void handleLifecycleAction('resume')} className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 px-3 py-2 text-xs text-emerald-300"><Play className="h-3.5 w-3.5" /> Resume</button>
                    <button type="button" onClick={() => void handleLifecycleAction('stop')} className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 px-3 py-2 text-xs text-rose-300"><Square className="h-3.5 w-3.5" /> Stop</button>
                  </>
                )}
                <button
                  type="button"
                  disabled={simRunning}
                  onClick={() => void handleCompareStrategies()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50"
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  Paired 3-Seed All-7 Comparison
                </button>
              </div>
            </div>

            {activeBgStatus && (
              <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3 text-xs flex flex-wrap justify-between gap-2">
                <span>Live Background Run: <strong className="font-mono text-cyan-300">{activeBgRunId || 'completed'}</strong></span>
                <span>State: <strong>{String(activeBgStatus.lifecycle_state ?? 'RUNNING')}</strong> • Clock: {String(activeBgStatus.clock_mins ?? 0)}m ({String(activeBgStatus.progress_pct ?? 0)}%)</span>
              </div>
            )}

            {wsMessages.length > 0 && (
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-xs">
                <h3 className="mb-1.5 font-semibold text-slate-300">Live WebSocket Lifecycle Stream</h3>
                <div className="max-h-28 overflow-y-auto space-y-1 font-mono text-[11px] text-slate-400">
                  {wsMessages.slice(0, 8).map((m) => (
                    <div key={m.id}>{m.type}: {m.summary}</div>
                  ))}
                </div>
              </div>
            )}

            {compareData && (
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <h3 className="mb-2 text-sm font-semibold text-slate-200">Paired Strategy Comparison ({String(compareData.scenario_id)})</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead className="border-b border-slate-800 text-slate-400">
                      <tr>
                        <th className="py-2 pr-4">Strategy</th>
                        <th className="py-2 pr-4">Completion</th>
                        <th className="py-2 pr-4">Mean Delivery</th>
                        <th className="py-2 pr-4">On-Time</th>
                        <th className="py-2 pr-4">Quality</th>
                        <th className="py-2">Distance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {Object.entries((compareData.strategies as Record<string, Record<string, number>>) || {}).map(([name, m]) => (
                        <tr key={name}>
                          <td className="py-2 pr-4 font-mono text-cyan-300">{name}</td>
                          <td className="py-2 pr-4">{((m.mean_completion_rate ?? 0) * 100).toFixed(1)}%</td>
                          <td className="py-2 pr-4">{(m.mean_delivery_mins ?? 0).toFixed(2)} ± {(m.std_delivery_mins ?? 0).toFixed(2)} m</td>
                          <td className="py-2 pr-4">{((m.mean_on_time_rate ?? 0) * 100).toFixed(1)}%</td>
                          <td className="py-2 pr-4">{(m.mean_quality ?? 0).toFixed(4)}</td>
                          <td className="py-2">{(m.mean_distance_km ?? 0).toFixed(2)} km</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'quality' && (
          <div className="space-y-4">
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
              Disclaimer: Quality profiles and Newton cooling/warming proxies use hypothetical simulation parameters (`hypothetical_simulation_v1`) and are <strong>not</strong> food-safety certified.
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 overflow-x-auto">
              <h2 className="mb-3 text-sm font-semibold text-slate-200">Configurable Food Quality Profiles ({qualityProfiles.length})</h2>
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2 pr-4">Category</th>
                    <th className="py-2 pr-4">Decay k (/min)</th>
                    <th className="py-2 pr-4">Min Threshold</th>
                    <th className="py-2 pr-4">Initial Temp</th>
                    <th className="py-2">Food Safety Certified</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {qualityProfiles.map((p) => (
                    <tr key={String(p.category)}>
                      <td className="py-2 pr-4 font-semibold text-cyan-300">{String(p.category)}</td>
                      <td className="py-2 pr-4">{Number(p.deterioration_k_per_min).toFixed(3)}</td>
                      <td className="py-2 pr-4">{Number(p.min_quality_threshold).toFixed(2)}</td>
                      <td className="py-2 pr-4">{Number(p.initial_temp_c).toFixed(1)} °C</td>
                      <td className="py-2 text-amber-300">{String(p.is_food_safety_certified)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'ml-health' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                <Brain className="h-4 w-4 text-cyan-400" />
                Interactive ML ETA Predictor (Synthetic-Trained)
              </h2>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="ml-dist" className="block text-xs text-slate-400 mb-1">Road Dist (km)</label>
                  <input id="ml-dist" type="number" step="0.5" value={mlDistKm} onChange={(e) => setMlDistKm(Number(e.target.value))} className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs" />
                </div>
                <div>
                  <label htmlFor="ml-prep" className="block text-xs text-slate-400 mb-1">Est Prep (m)</label>
                  <input id="ml-prep" type="number" value={mlPrepMins} onChange={(e) => setMlPrepMins(Number(e.target.value))} className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs" />
                </div>
                <div>
                  <label htmlFor="ml-cat" className="block text-xs text-slate-400 mb-1">Category</label>
                  <select id="ml-cat" value={mlCategory} onChange={(e) => setMlCategory(e.target.value)} className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs">
                    {['PIZZA', 'BURGERS', 'FRIES', 'BIRYANI', 'ICE_CREAM'].map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <button type="button" onClick={() => void handlePredictEta()} className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400">
                Predict ETA &amp; Conformal Interval
              </button>
              {mlPred && (
                <div className="rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs space-y-1">
                  <div className="flex justify-between"><span>Predicted ETA ({String(mlPred.prediction_source)}):</span><strong className="text-cyan-300">{String(mlPred.predicted_eta_mins)} mins</strong></div>
                  <div className="flex justify-between"><span>90% Conformal Interval:</span><span>[{String(mlPred.eta_lower_mins)}, {String(mlPred.eta_upper_mins)}] mins</span></div>
                  <div className="flex justify-between"><span>Delay Risk:</span><span>{String(mlPred.delay_risk_label)} ({(Number(mlPred.delay_risk_prob) * 100).toFixed(1)}%)</span></div>
                </div>
              )}
              <div className="pt-2">
                <h3 className="mb-2 text-xs font-semibold text-slate-300">Held-Out Test Comparison</h3>
                <div className="space-y-1 text-xs tabular-nums">
                  {Object.entries(etaModels).map(([name, info]) => {
                    const t = (info.test as Record<string, number> | undefined) ?? {};
                    return (
                      <div key={name} className="flex justify-between border-b border-slate-800/60 py-1">
                        <span className="font-mono text-slate-300">{name}</span>
                        <span>MAE {t.mae?.toFixed(3)}m • R² {t.r2?.toFixed(4)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                <Server className="h-4 w-4 text-emerald-400" />
                Distributed System Observability
              </h2>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between border-b border-slate-800/70 py-1.5">
                  <span className="text-slate-400">Replica ID &amp; Uptime</span>
                  <span className="font-mono text-slate-200">{String(health?.replica_id || 'replica-local')} ({String(health?.uptime_seconds ?? 0)}s)</span>
                </div>
                <div className="flex justify-between border-b border-slate-800/70 py-1.5">
                  <span className="text-slate-400">API &amp; PostgreSQL</span>
                  <span className="inline-flex items-center gap-1 text-emerald-300"><CheckCircle2 className="h-3.5 w-3.5" /> {String(health?.api_status || 'unknown')} / {health?.postgres_connected ? 'connected' : 'offline'}</span>
                </div>
                <div className="flex justify-between border-b border-slate-800/70 py-1.5">
                  <span className="text-slate-400">Redis &amp; Distributed Rate Limiter</span>
                  <span className={health?.redis_connected ? 'text-emerald-300' : 'text-amber-300'}>
                    {health?.redis_connected ? 'Connected' : (health?.redis_enabled ? 'Unavailable (Fallback)' : 'Disabled (Single-Instance)')}
                    {' • '}
                    {health?.rate_limiter_distributed ? 'Distributed' : 'In-Memory'}
                  </span>
                </div>
                <div className="flex justify-between border-b border-slate-800/70 py-1.5">
                  <span className="text-slate-400">Redis Cache Hits / Misses / PubSub</span>
                  <span className="tabular-nums">{String(health?.cache_hits ?? 0)} / {String(health?.cache_misses ?? 0)} / {String(health?.pubsub_published ?? 0)}</span>
                </div>
                <div className="flex justify-between border-b border-slate-800/70 py-1.5">
                  <span className="text-slate-400">Active ML Model</span>
                  <span className="inline-flex items-center gap-1 text-cyan-300"><Cpu className="h-3.5 w-3.5" /> {String(mlHealth.selected_eta_algorithm || 'rule_based')} ({String(mlHealth.model_version || 'v1')})</span>
                </div>
                <div className="flex justify-between border-b border-slate-800/70 py-1.5">
                  <span className="text-slate-400">WebSockets / Active Sim Jobs</span>
                  <span className="tabular-nums">{String(health?.websocket_clients ?? 0)} / {String(health?.active_des_runs ?? 0)}</span>
                </div>
                <div className="flex justify-between border-b border-slate-800/70 py-1.5">
                  <span className="text-slate-400">API P95 Latency / 5xx Rate</span>
                  <span className="tabular-nums text-slate-200">
                    {Number((health?.observability as Record<string, unknown> | undefined)?.http_latency_ms_p95 ?? 0).toFixed(1)} ms
                    {' • '}
                    {(Number((health?.observability as Record<string, unknown> | undefined)?.http_5xx_rate ?? 0) * 100).toFixed(2)}%
                  </span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-400">OpenTelemetry Tracing &amp; Grafana</span>
                  <span className="inline-flex items-center gap-2">
                    <span className={((health?.observability as Record<string, unknown> | undefined)?.otel as Record<string, unknown> | undefined)?.configured ? 'text-emerald-300' : 'text-slate-400'}>
                      {((health?.observability as Record<string, unknown> | undefined)?.otel as Record<string, unknown> | undefined)?.configured ? 'OTLP Active' : 'Disabled'}
                    </span>
                    {Boolean(health?.grafana_url) && (
                      <a
                        href={String(health?.grafana_url)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-cyan-400 hover:text-cyan-300 underline"
                      >
                        Grafana
                      </a>
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'benchmarks' && (
          <div className="space-y-6">
            {!benchmarkData ? (
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 text-xs text-slate-400">
                No Phase 10 benchmark artifact loaded yet. Run `python -m scripts.phase10_benchmark_suite` to generate `phase10_summary.json`.
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 overflow-x-auto">
                  <h2 className="mb-3 text-sm font-semibold text-slate-200">Fleet Simulation Scaling (Synthetic Workloads)</h2>
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead className="border-b border-slate-800 text-slate-400">
                      <tr>
                        <th className="py-2 pr-4">Scenario</th>
                        <th className="py-2 pr-4">Strategy</th>
                        <th className="py-2 pr-4">Delivered / Eligible</th>
                        <th className="py-2 pr-4">Events/s</th>
                        <th className="py-2 pr-4">Wall Time</th>
                        <th className="py-2">Peak Mem</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {((benchmarkData.fleet_scaling as Array<Record<string, unknown>>) || []).map((r) => (
                        <tr key={String(r.scenario_id)}>
                          <td className="py-2 pr-4 font-mono text-cyan-300">{String(r.scenario_id)}</td>
                          <td className="py-2 pr-4">{String(r.strategy)}</td>
                          <td className="py-2 pr-4">{String(r.orders_delivered)} / {String(r.orders_eligible)}</td>
                          <td className="py-2 pr-4">{String(r.events_per_sec)}</td>
                          <td className="py-2 pr-4">{Number(r.wall_clock_ms).toFixed(1)} ms</td>
                          <td className="py-2">{Number(r.peak_memory_kib).toFixed(1)} KiB</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 overflow-x-auto">
                    <h3 className="mb-2 text-sm font-semibold text-slate-200">PostgreSQL + PostGIS Spatial Scaling</h3>
                    <table className="w-full text-left text-xs tabular-nums">
                      <thead className="border-b border-slate-800 text-slate-400">
                        <tr><th className="py-1.5 pr-3">Rows</th><th className="py-1.5 pr-3">Seq Scan</th><th className="py-1.5 pr-3">GiST Index</th><th className="py-1.5">Build</th></tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {(((benchmarkData.postgresql as Record<string, unknown> | undefined)?.spatial_scales as Array<Record<string, unknown>>) || []).map((r) => (
                          <tr key={String(r.rows)}>
                            <td className="py-1.5 pr-3">{String(r.rows)}</td>
                            <td className="py-1.5 pr-3">{Number(r.seq_ms).toFixed(2)} ms</td>
                            <td className="py-1.5 pr-3 text-emerald-300">{Number(r.gist_ms).toFixed(2)} ms</td>
                            <td className="py-1.5">{Number(r.index_build_ms).toFixed(1)} ms</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 overflow-x-auto">
                    <h3 className="mb-2 text-sm font-semibold text-slate-200">API Concurrency &amp; WebSocket Capacity</h3>
                    <table className="w-full text-left text-xs tabular-nums">
                      <thead className="border-b border-slate-800 text-slate-400">
                        <tr><th className="py-1.5 pr-3">Concurrency</th><th className="py-1.5 pr-3">RPS</th><th className="py-1.5 pr-3">P50</th><th className="py-1.5 pr-3">P95</th><th className="py-1.5">Errors</th></tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {(((benchmarkData.api_and_ws as Record<string, unknown> | undefined)?.api_load as Array<Record<string, unknown>>) || []).map((r) => (
                          <tr key={String(r.concurrency)}>
                            <td className="py-1.5 pr-3">{String(r.concurrency)}</td>
                            <td className="py-1.5 pr-3 text-cyan-300">{String(r.rps)}</td>
                            <td className="py-1.5 pr-3">{Number(r.median).toFixed(1)} ms</td>
                            <td className="py-1.5 pr-3">{Number(r.p95).toFixed(1)} ms</td>
                            <td className="py-1.5">{String(r.errors)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function MetricCard({ label, value, sub, accent }: { label: string; value: string; sub: string; accent: 'cyan' | 'emerald' | 'amber' }) {
  const ring = accent === 'emerald' ? 'border-emerald-500/30 text-emerald-300' : accent === 'amber' ? 'border-amber-500/30 text-amber-300' : 'border-cyan-500/30 text-cyan-300';
  return (
    <div className={`rounded-xl border bg-slate-900/70 p-4 ${ring}`}>
      <p className="text-xs font-medium text-slate-400">{label}</p>
      <p className="mt-1.5 text-2xl font-semibold tabular-nums">{value}</p>
      <p className="mt-1 text-[11px] text-slate-400">{sub}</p>
    </div>
  );
}
