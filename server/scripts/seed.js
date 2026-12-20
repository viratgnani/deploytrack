// Seeds a demo account with realistic data for screenshots and demos.
// Usage: npm run seed   (demo login: demo@deploytrack.dev / demopass123)
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const User = require('../src/models/User');
const Service = require('../src/models/Service');
const Deployment = require('../src/models/Deployment');

const DAY = 24 * 60 * 60 * 1000;
const rand = (n) => Math.floor(Math.random() * n);
const pick = (arr) => arr[rand(arr.length)];

async function main() {
  await connectDB();

  await User.deleteOne({ email: 'demo@deploytrack.dev' });
  const user = await User.create({ name: 'Demo User', email: 'demo@deploytrack.dev', password: 'demopass123' });

  const services = await Service.insertMany([
    { owner: user.id, name: 'payments-api', tier: 'critical', description: 'Handles card payments and refunds.', repoUrl: 'https://github.com/example/payments-api' },
    { owner: user.id, name: 'web-frontend', tier: 'standard', description: 'Customer-facing React app.' },
    { owner: user.id, name: 'notification-worker', tier: 'standard', description: 'Email and push delivery queue consumer.' },
    { owner: user.id, name: 'ml-recommender', tier: 'experimental', description: 'Prototype recommendation service.' },
  ]);

  const outcomes = ['success', 'success', 'success', 'success', 'failed', 'rolled_back'];
  const docs = [];
  for (let i = 0; i < 45; i += 1) {
    const created = new Date(Date.now() - rand(30) * DAY - rand(DAY));
    const status = i < 3 ? pick(['pending', 'in_progress']) : pick(outcomes);
    const startedAt = status === 'pending' ? undefined : new Date(created.getTime() + 30 * 1000);
    const finished = ['success', 'failed', 'rolled_back'].includes(status);
    docs.push({
      owner: user.id,
      service: pick(services).id,
      version: `v${1 + rand(3)}.${rand(10)}.${rand(20)}`,
      environment: pick(['dev', 'staging', 'production']),
      status,
      notes: status === 'failed' ? 'Health check did not pass within timeout.' : '',
      startedAt,
      finishedAt: finished ? new Date(startedAt.getTime() + (60 + rand(600)) * 1000) : undefined,
      createdAt: created,
      updatedAt: created,
    });
  }
  await Deployment.insertMany(docs);

  console.log(`Seeded ${services.length} services and ${docs.length} deployments.`);
  console.log('Login: demo@deploytrack.dev / demopass123');
  await mongoose.disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
