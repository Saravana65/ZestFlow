import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { MockApiError, MockSimulationEngine } from './simulationEngine';

const ALLOWED_ORIGINS = new Set(['http://localhost:5173', 'http://127.0.0.1:5173']);

export interface MockServerOptions {
  port?: number;
  clock?: () => number;
  tickIntervalMs?: number;
  simSecondsPerTick?: number;
}

export interface MockServerHandle {
  engine: MockSimulationEngine;
  httpServer: Server;
  wsServer: WebSocketServer;
  start: () => Promise<number>;
  close: () => Promise<void>;
}

function setCorsHeaders(req: IncomingMessage, res: ServerResponse): void {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  } else {
    res.setHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('X-ZestFlow-Server', 'development-mock-server');
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : (chunk as Buffer));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) {
    return {};
  }
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new MockApiError(422, 'Malformed JSON request body');
  }
}

export function createMockServer(options: MockServerOptions = {}): MockServerHandle {
  const port = options.port ?? 8000;
  const tickIntervalMs = options.tickIntervalMs ?? 1000;
  const engine = new MockSimulationEngine({
    ...(options.clock ? { clock: options.clock } : {}),
    ...(options.simSecondsPerTick !== undefined
      ? { simSecondsPerTick: options.simSecondsPerTick }
      : {}),
  });

  const wsServer = new WebSocketServer({ noServer: true });
  let tickTimer: ReturnType<typeof setInterval> | null = null;

  const broadcastSnapshot = (snapshotJson: string): void => {
    for (const client of wsServer.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(snapshotJson);
      }
    }
  };

  wsServer.on('connection', (socket) => {
    socket.send(JSON.stringify(engine.getSnapshot()));

    socket.on('message', (data) => {
      const text = typeof data === 'string' ? data : Buffer.from(data as Buffer).toString('utf8');
      if (text === 'RESET') {
        engine.reset();
        broadcastSnapshot(JSON.stringify(engine.getSnapshot()));
      }
    });
  });

  const httpServer = createServer((req, res) => {
    void handleHttpRequest(req, res, engine, broadcastSnapshot);
  });

  httpServer.on('upgrade', (req, socket, head) => {
    const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
    if (pathname !== '/ws/simulation') {
      socket.destroy();
      return;
    }
    wsServer.handleUpgrade(req, socket, head, (ws) => {
      wsServer.emit('connection', ws, req);
    });
  });

  const start = async (): Promise<number> => {
    await new Promise<void>((resolve, reject) => {
      httpServer.once('error', reject);
      httpServer.listen(port, '127.0.0.1', () => {
        httpServer.off('error', reject);
        resolve();
      });
    });

    tickTimer = setInterval(() => {
      if (!engine.isRunning()) {
        return;
      }
      const snapshot = engine.tick();
      broadcastSnapshot(JSON.stringify(snapshot));
    }, tickIntervalMs);

    const address = httpServer.address();
    return typeof address === 'object' && address !== null ? address.port : port;
  };

  const close = async (): Promise<void> => {
    if (tickTimer !== null) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
    for (const client of wsServer.clients) {
      client.terminate();
    }
    await new Promise<void>((resolve) => {
      wsServer.close(() => {
        resolve();
      });
    });
    httpServer.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      httpServer.close((err) => {
        if (err) {
          reject(err);
          return;
        }
        resolve();
      });
    });
  };

  return { engine, httpServer, wsServer, start, close };
}

async function handleHttpRequest(
  req: IncomingMessage,
  res: ServerResponse,
  engine: MockSimulationEngine,
  broadcastSnapshot: (snapshotJson: string) => void,
): Promise<void> {
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;

  try {
    if (req.method === 'GET' && pathname === '/health') {
      const snapshot = engine.getSnapshot();
      sendJson(res, 200, {
        status: 'ok',
        mock_server: true,
        running: engine.isRunning(),
        demo_mode: true,
        sim_time: snapshot.sim_time,
        active_algorithm: snapshot.active_algorithm,
        active_orders: snapshot.orders.filter((o) => o.state !== 'DELIVERED').length,
        riders: snapshot.riders.length,
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/simulation/state') {
      sendJson(res, 200, engine.getSnapshot());
      return;
    }

    if (req.method === 'POST' && pathname === '/simulation/start') {
      engine.start();
      sendJson(res, 200, {
        success: true,
        running: engine.isRunning(),
        sim_time: engine.getSimTimeIso(),
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/simulation/pause') {
      engine.pause();
      sendJson(res, 200, {
        success: true,
        running: engine.isRunning(),
        sim_time: engine.getSimTimeIso(),
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/simulation/reset') {
      engine.reset();
      const snapshot = engine.getSnapshot();
      broadcastSnapshot(JSON.stringify(snapshot));
      sendJson(res, 200, {
        success: true,
        running: engine.isRunning(),
        sim_time: snapshot.sim_time,
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/orders/create') {
      const body = await readJsonBody(req);
      const result = engine.createOrder(body);
      sendJson(res, 201, result);
      return;
    }

    if (req.method === 'POST' && pathname === '/chaos/traffic') {
      const body = await readJsonBody(req);
      const result = engine.applyTraffic(body);
      sendJson(res, 200, result);
      return;
    }

    if (req.method === 'POST' && pathname === '/chaos/kitchen-delay') {
      const body = await readJsonBody(req);
      const result = engine.applyKitchenDelay(body);
      sendJson(res, 200, result);
      return;
    }

    if (req.method === 'POST' && pathname === '/chaos/spawn-pool-order') {
      const body = await readJsonBody(req);
      const result = engine.spawnPoolOrder(body);
      sendJson(res, 200, result);
      return;
    }

    sendJson(res, 404, { detail: `Route ${req.method ?? 'UNKNOWN'} ${pathname} not found` });
  } catch (error) {
    if (error instanceof MockApiError) {
      sendJson(res, error.statusCode, { detail: error.message });
      return;
    }
    sendJson(res, 500, { detail: 'Internal mock server error' });
  }
}
