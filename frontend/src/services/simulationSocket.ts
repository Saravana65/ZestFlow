import { SimulationSnapshotSchema } from '../schemas/simulation';
import { useSimulationStore } from '../store/simulationStore';
import { env } from './env';

export interface SimulationSocketOptions {
  wsUrl?: string;
  baseReconnectDelayMs?: number;
  maxReconnectDelayMs?: number;
  staleThresholdMs?: number;
  webSocketFactory?: (url: string) => WebSocket;
}

const DEFAULT_BASE_RECONNECT_MS = 1000;
const DEFAULT_MAX_RECONNECT_MS = 15000;
const DEFAULT_STALE_THRESHOLD_MS = 3500;

export class SimulationSocketClient {
  private readonly wsUrl: string;
  private readonly baseReconnectDelayMs: number;
  private readonly maxReconnectDelayMs: number;
  private readonly staleThresholdMs: number;
  private readonly webSocketFactory: (url: string) => WebSocket;

  private socket: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private staleTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempt = 0;
  private intentionalClose = false;

  public constructor(options: SimulationSocketOptions = {}) {
    this.wsUrl = options.wsUrl ?? env.VITE_WS_URL;
    this.baseReconnectDelayMs = options.baseReconnectDelayMs ?? DEFAULT_BASE_RECONNECT_MS;
    this.maxReconnectDelayMs = options.maxReconnectDelayMs ?? DEFAULT_MAX_RECONNECT_MS;
    this.staleThresholdMs = options.staleThresholdMs ?? DEFAULT_STALE_THRESHOLD_MS;
    this.webSocketFactory = options.webSocketFactory ?? ((url) => new WebSocket(url));
  }

  public connect(): void {
    if (
      this.socket &&
      (this.socket.readyState === WebSocket.CONNECTING || this.socket.readyState === WebSocket.OPEN)
    ) {
      return;
    }

    this.intentionalClose = false;
    this.clearReconnectTimer();

    const store = useSimulationStore.getState();
    store.setConnectionStatus('connecting');

    const socket = this.webSocketFactory(this.wsUrl);
    this.socket = socket;

    socket.onopen = () => {
      if (this.socket !== socket) {
        return;
      }
      this.reconnectAttempt = 0;
      const current = useSimulationStore.getState();
      current.setConnectionStatus('connected');
      current.setError(null);
      this.resetStaleTimer();
    };

    socket.onmessage = (event: MessageEvent) => {
      if (this.socket !== socket) {
        return;
      }
      this.handleMessage(event.data);
    };

    socket.onerror = () => {
      if (this.socket !== socket) {
        return;
      }
      useSimulationStore.getState().setError('WebSocket connection error');
    };

    socket.onclose = () => {
      if (this.socket !== socket) {
        return;
      }
      this.socket = null;
      this.clearStaleTimer();

      if (this.intentionalClose) {
        useSimulationStore.getState().setConnectionStatus('disconnected');
        return;
      }

      useSimulationStore.getState().setConnectionStatus('disconnected');
      this.scheduleReconnect();
    };
  }

  public disconnect(): void {
    this.intentionalClose = true;
    this.reconnectAttempt = 0;
    this.clearReconnectTimer();
    this.clearStaleTimer();

    const socket = this.socket;
    this.socket = null;

    if (
      socket &&
      (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)
    ) {
      socket.close();
    }

    useSimulationStore.getState().setConnectionStatus('disconnected');
  }

  public sendReset(): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.socket.send('RESET');
    return true;
  }

  private handleMessage(rawData: unknown): void {
    if (typeof rawData !== 'string') {
      useSimulationStore.getState().setError('Received non-text WebSocket frame');
      return;
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawData) as unknown;
    } catch {
      useSimulationStore.getState().setError('Malformed JSON received on simulation stream');
      return;
    }

    const validated = SimulationSnapshotSchema.safeParse(parsedJson);
    if (!validated.success) {
      const reason = validated.error.issues[0]?.message ?? 'Snapshot schema validation failed';
      useSimulationStore.getState().setError(`Invalid snapshot payload: ${reason}`);
      return;
    }

    const store = useSimulationStore.getState();
    store.setSnapshot(validated.data, Date.now());
    store.setConnectionStatus('connected');
    this.resetStaleTimer();
  }

  private scheduleReconnect(): void {
    this.clearReconnectTimer();
    const delay = Math.min(
      this.baseReconnectDelayMs * 2 ** this.reconnectAttempt,
      this.maxReconnectDelayMs,
    );
    this.reconnectAttempt += 1;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.intentionalClose) {
        this.connect();
      }
    }, delay);
  }

  private resetStaleTimer(): void {
    this.clearStaleTimer();
    this.staleTimer = setTimeout(() => {
      useSimulationStore.getState().setStale(true);
    }, this.staleThresholdMs);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private clearStaleTimer(): void {
    if (this.staleTimer !== null) {
      clearTimeout(this.staleTimer);
      this.staleTimer = null;
    }
  }
}

export const simulationSocket = new SimulationSocketClient();
