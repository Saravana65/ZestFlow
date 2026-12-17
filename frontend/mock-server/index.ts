import { createMockServer } from './server';

const PORT = 8000;
const server = createMockServer({ port: PORT });

async function main(): Promise<void> {
  const boundPort = await server.start();
  console.log(
    `[ZestFlow DEVELOPMENT MOCK SERVER] Listening on http://127.0.0.1:${String(boundPort)} and ws://127.0.0.1:${String(boundPort)}/ws/simulation`,
  );
  console.log(
    '[ZestFlow DEVELOPMENT MOCK SERVER] Note: Port 8000 cannot be shared with the FastAPI backend simultaneously.',
  );
}

const shutdown = (): void => {
  console.log('[ZestFlow DEVELOPMENT MOCK SERVER] Shutting down...');
  void server.close().finally(() => {
    process.exit(0);
  });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

void main();
