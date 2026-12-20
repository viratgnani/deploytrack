const mongoose = require('mongoose');

let memoryServer;

// Uses MONGODB_URI_TEST when provided (e.g. CI service container), otherwise
// spins up an in-memory MongoDB (binary is downloaded on first run).
async function connect() {
  let uri = process.env.MONGODB_URI_TEST;
  if (!uri) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri('deploytrack_test');
  }
  await mongoose.connect(uri);
}

async function clear() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}

async function disconnect() {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
}

module.exports = { connect, clear, disconnect };
