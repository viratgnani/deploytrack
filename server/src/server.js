const mongoose = require('mongoose');
const env = require('./config/env');
const { connectDB } = require('./config/db');
const createApp = require('./app');

async function start() {
  await connectDB();
  console.log('MongoDB connected');
  const server = createApp().listen(env.port, () => console.log(`API listening on :${env.port}`));

  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
