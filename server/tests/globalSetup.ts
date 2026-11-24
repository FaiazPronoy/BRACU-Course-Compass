import { MongoMemoryServer } from 'mongodb-memory-server';
import { spawn, ChildProcess } from 'child_process';

const serverDir = process.cwd();
// another app on the machine may already hold the default port
const PORT = process.env.TEST_PORT || '3100';

let mongo: MongoMemoryServer;
let server: ChildProcess;

async function waitForServer(url: string, timeoutMs = 40000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`server did not start within ${timeoutMs}ms`);
}

export async function setup({ provide }: any) {
  try {
    const stale = await fetch(`http://localhost:${PORT}/`);
    if (stale.ok) {
      throw new Error(`port ${PORT} is already in use; set TEST_PORT or stop that process`);
    }
  } catch (err: any) {
    if (err.message?.includes('already in use')) {
      // vitest 5 can hide a setup error behind "No test files found", so say it plainly first
      console.error(`\n[globalSetup] ${err.message}\n`);
      throw err;
    }
  }

  // a busy laptop can take longer than the 10 second default to start mongod
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  const uri = mongo.getUri('coursecompass_test');
  provide('mongoUri', uri);
  provide('baseUrl', `http://localhost:${PORT}/api/v1`);

  server = spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['ts-node-dev', '--transpile-only', '--no-notify', 'src/server.ts'],
    {
      cwd: serverDir,
      env: {
        ...process.env,
        DATABASE_URL: uri,
        PORT,
        NODE_ENV: 'test',
        RATE_LIMIT_AUTH: '100000',
        JWT_ACCESS_SECRET: 'test-access-secret',
        JWT_REFRESH_SECRET: 'test-refresh-secret',
        JWT_ACCESS_EXPIRES_IN: '1h',
        JWT_REFRESH_EXPIRES_IN: '365d',
        SUPER_ADMIN_EMAIL: 'admin@bracu.ac.bd',
        SUPER_ADMIN_PASSWORD: 'Admin@1234',
      },
      stdio: 'inherit',
      shell: process.platform === 'win32',
      detached: process.platform !== 'win32',
    }
  );

  try {
    await waitForServer(`http://localhost:${PORT}/`);
  } catch (err) {
    // never leave a half-started server holding the port for the next run
    await teardown();
    throw err;
  }
}

// waits for the kill to finish, or the next run finds the port still taken
function stopServer(): Promise<void> {
  const pid = server?.pid;
  if (!pid) return Promise.resolve();
  if (process.platform !== 'win32') {
    try { process.kill(-pid, 'SIGTERM'); } catch { /* already gone */ }
    return Promise.resolve();
  }
  return new Promise((done) => {
    const kill = spawn('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore' });
    kill.on('exit', () => done());
    kill.on('error', () => done());
  });
}

export async function teardown() {
  await stopServer();
  if (mongo) await mongo.stop();
}
