import { Activity, Radio, Route } from 'lucide-react';
import { motion } from 'motion/react';
import { env } from '../services/env';
import { useSimulationStore } from '../store/simulationStore';

export function App() {
  const connectionStatus = useSimulationStore((state) => state.connectionStatus);
  const snapshot = useSimulationStore((state) => state.snapshot);

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="w-full max-w-2xl rounded-xl border border-slate-800 bg-slate-900/80 p-8 shadow-xl"
      >
        <header className="flex items-center justify-between border-b border-slate-800 pb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
              <Route className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-white">ZestFlow</h1>
              <p className="text-sm text-slate-400">
                Real-Time Campus Logistics Simulator — Frontend Shell
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-medium text-slate-300">
            <Radio className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Status: {connectionStatus}</span>
          </span>
        </header>

        <dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">
              REST API Base URL
            </dt>
            <dd className="mt-1 font-mono text-sm text-slate-200 break-all">
              {env.VITE_API_BASE_URL}
            </dd>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">
              WebSocket Stream URL
            </dt>
            <dd className="mt-1 font-mono text-sm text-slate-200 break-all">{env.VITE_WS_URL}</dd>
          </div>
        </dl>

        <footer className="mt-6 flex items-center justify-between border-t border-slate-800 pt-4 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Activity className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            Phase 1 Foundation Ready
          </span>
          <span>Algorithm: {snapshot ? snapshot.active_algorithm : 'Awaiting stream'}</span>
        </footer>
      </motion.section>
    </main>
  );
}
