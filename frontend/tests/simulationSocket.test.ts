import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SIM_START_MS } from '../mock-server/fixtures';
import { MockSimulationEngine } from '../mock-server/simulationEngine';
import { SimulationSocketClient } from '../src/services/simulationSocket';
import { useSimulationStore } from '../src/store/simulationStore';

class FakeWebSocket {
  public static readonly CONNECTING = 0;
  public static readonly OPEN = 1;
  public static readonly CLOSING = 2;
  public static readonly CLOSED = 3;

  public readyState = FakeWebSocket.CONNECTING;
  public onopen: ((ev: Event) => void) | null = null;
  public onmessage: ((ev: MessageEvent) => void) | null = null;
  public onerror: ((ev: Event) => void) | null = null;
  public onclose: ((ev: CloseEvent) => void) | null = null;
  public sentMessages: string[] = [];

  public open(): void {
    this.readyState = FakeWebSocket.OPEN;
    this.onopen?.(new Event('open'));
  }

  public receive(data: string): void {
    this.onmessage?.(new MessageEvent('message', { data }));
  }

  public send(data: string): void {
    this.sentMessages.push(data);
  }

  public close(): void {
    this.readyState = FakeWebSocket.CLOSED;
    this.onclose?.(new CloseEvent('close'));
  }
}

describe('SimulationSocketClient', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useSimulationStore.getState().reset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('preserves last valid snapshot when malformed payload arrives and sends RESET', () => {
    const sockets: FakeWebSocket[] = [];
    const client = new SimulationSocketClient({
      wsUrl: 'ws://localhost:8000/ws/simulation',
      webSocketFactory: () => {
        const ws = new FakeWebSocket();
        sockets.push(ws);
        return ws as unknown as WebSocket;
      },
    });

    client.connect();
    expect(sockets).toHaveLength(1);
    const socket = sockets[0];
    expect(socket).toBeDefined();
    socket?.open();

    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    const validSnapshot = engine.getSnapshot();
    socket?.receive(JSON.stringify(validSnapshot));

    expect(useSimulationStore.getState().snapshot?.sim_time).toBe(validSnapshot.sim_time);
    expect(useSimulationStore.getState().connectionStatus).toBe('connected');

    socket?.receive('{not-valid-json');
    expect(useSimulationStore.getState().snapshot?.sim_time).toBe(validSnapshot.sim_time);
    expect(useSimulationStore.getState().lastError).toMatch(/Malformed JSON/i);

    expect(client.sendReset()).toBe(true);
    expect(socket?.sentMessages).toEqual(['RESET']);

    client.disconnect();
  });

  it('reconnects with exponential backoff on unexpected close and stops on intentional disconnect', () => {
    const sockets: FakeWebSocket[] = [];
    const client = new SimulationSocketClient({
      wsUrl: 'ws://localhost:8000/ws/simulation',
      baseReconnectDelayMs: 1000,
      maxReconnectDelayMs: 4000,
      staleThresholdMs: 3000,
      webSocketFactory: () => {
        const ws = new FakeWebSocket();
        sockets.push(ws);
        return ws as unknown as WebSocket;
      },
    });

    client.connect();
    // Duplicate connect call while CONNECTING should not open another socket
    client.connect();
    expect(sockets).toHaveLength(1);

    sockets[0]?.open();
    vi.advanceTimersByTime(3000);
    expect(useSimulationStore.getState().isStale).toBe(true);

    // Unexpected close triggers reconnect after 1000ms
    sockets[0]?.close();
    vi.advanceTimersByTime(999);
    expect(sockets).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(sockets).toHaveLength(2);

    // Intentional disconnect prevents further reconnects
    client.disconnect();
    vi.advanceTimersByTime(10000);
    expect(sockets).toHaveLength(2);
    expect(useSimulationStore.getState().connectionStatus).toBe('disconnected');
  });
});
