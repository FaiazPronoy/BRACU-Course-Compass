import { Server } from 'http';
import mongoose from 'mongoose';
import { app } from './app'; // Import only `app` now
import config from './config';
import seedSuperAdmin from './db/seedSuperAdmin';

let server: Server | undefined;

const shutDown = (reason: string, err: unknown) => {
  console.error(reason, err);
  if (server) server.close(() => process.exit(1));
  else process.exit(1);
};

async function main() {
  try {
    // Connect to MongoDB
    await mongoose.connect(config.database_url as string);

    // Seed super admin data
    await seedSuperAdmin();

    // Create and listen on the server
    server = app.listen(config.port, () => {
      console.log(`App is listening on port ${config.port}`);
    });
  } catch (err) {
    shutDown('Could not start the server', err);
  }
}

// a deploy sends SIGTERM: finish the requests in flight, then leave cleanly
const stop = (signal: string) => {
  console.log(`${signal} received, shutting down`);
  const done = () => mongoose.disconnect().finally(() => process.exit(0));
  if (server) server.close(done);
  else done();
  setTimeout(() => process.exit(1), 10000).unref();
};
process.on('SIGTERM', () => stop('SIGTERM'));
process.on('SIGINT', () => stop('SIGINT'));

process.on('unhandledRejection', (err) => shutDown('Unhandled rejection, shutting down', err));
process.on('uncaughtException', (err) => shutDown('Uncaught exception, shutting down', err));

main();
