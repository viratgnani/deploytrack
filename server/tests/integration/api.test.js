// End-to-end API tests against a real MongoDB (in-memory or MONGODB_URI_TEST).
const request = require('supertest');
const createApp = require('../../src/app');
const db = require('../helpers/db');

const app = createApp();
const creds = { name: 'Test User', email: 'test@example.com', password: 'supersecret1' };

let token;
const auth = () => ({ Authorization: `Bearer ${token}` });

async function registerAndLogin(user = creds) {
  const res = await request(app).post('/api/auth/register').send(user);
  return res.body.token;
}

beforeAll(db.connect);
afterAll(db.disconnect);
beforeEach(async () => {
  await db.clear();
  token = await registerAndLogin();
});

describe('auth', () => {
  it('registers, never returns the password, and rejects duplicates', async () => {
    await db.clear();
    const res = await request(app).post('/api/auth/register').send(creds);
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.password).toBeUndefined();

    const dup = await request(app).post('/api/auth/register').send(creds);
    expect(dup.status).toBe(409);
  });

  it('logs in with correct credentials and rejects wrong ones identically', async () => {
    const ok = await request(app).post('/api/auth/login').send({ email: creds.email, password: creds.password });
    expect(ok.status).toBe(200);

    const badPw = await request(app).post('/api/auth/login').send({ email: creds.email, password: 'wrongpass1' });
    const badUser = await request(app).post('/api/auth/login').send({ email: 'x@y.com', password: 'wrongpass1' });
    expect(badPw.status).toBe(401);
    expect(badUser.status).toBe(401);
    expect(badPw.body.message).toBe(badUser.body.message);
  });

  it('GET /auth/me returns the current user', async () => {
    const res = await request(app).get('/api/auth/me').set(auth());
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(creds.email);
  });
});

describe('services', () => {
  it('creates, lists, updates and deletes a service', async () => {
    const created = await request(app).post('/api/services').set(auth()).send({ name: 'payments-api', tier: 'critical' });
    expect(created.status).toBe(201);
    const id = created.body.data._id;

    const list = await request(app).get('/api/services').set(auth());
    expect(list.body.data).toHaveLength(1);

    const updated = await request(app).put(`/api/services/${id}`).set(auth()).send({ name: 'payments-api', description: 'Handles payments' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.description).toBe('Handles payments');

    const del = await request(app).delete(`/api/services/${id}`).set(auth());
    expect(del.status).toBe(204);
    const after = await request(app).get(`/api/services/${id}`).set(auth());
    expect(after.status).toBe(404);
  });

  it('rejects duplicate names and invalid payloads', async () => {
    await request(app).post('/api/services').set(auth()).send({ name: 'web' });
    const dup = await request(app).post('/api/services').set(auth()).send({ name: 'web' });
    expect(dup.status).toBe(409);

    const bad = await request(app).post('/api/services').set(auth()).send({ name: 'x', tier: 'nope' });
    expect(bad.status).toBe(400);
  });

  it('rejects malformed ids with 400', async () => {
    const res = await request(app).get('/api/services/not-an-id').set(auth());
    expect(res.status).toBe(400);
  });

  it('isolates data between users', async () => {
    const created = await request(app).post('/api/services').set(auth()).send({ name: 'private-svc' });
    const otherToken = await registerAndLogin({ name: 'Other', email: 'other@example.com', password: 'supersecret1' });
    const res = await request(app).get(`/api/services/${created.body.data._id}`).set({ Authorization: `Bearer ${otherToken}` });
    expect(res.status).toBe(404);
  });
});

describe('deployments', () => {
  let serviceId;
  beforeEach(async () => {
    const svc = await request(app).post('/api/services').set(auth()).send({ name: 'api' });
    serviceId = svc.body.data._id;
  });

  const create = (overrides = {}) =>
    request(app).post('/api/deployments').set(auth()).send({ service: serviceId, version: 'v1.0.0', environment: 'staging', ...overrides });

  it('creates a deployment in pending status', async () => {
    const res = await create();
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('pending');
  });

  it('rejects unknown service and invalid environment', async () => {
    const unknown = await create({ service: '507f1f77bcf86cd799439011' });
    expect(unknown.status).toBe(404);
    const badEnv = await create({ environment: 'moon' });
    expect(badEnv.status).toBe(400);
  });

  it('follows the status state machine and records timestamps', async () => {
    const { body } = await create();
    const id = body.data._id;

    const skip = await request(app).patch(`/api/deployments/${id}/status`).set(auth()).send({ status: 'success' });
    expect(skip.status).toBe(422);

    const start = await request(app).patch(`/api/deployments/${id}/status`).set(auth()).send({ status: 'in_progress' });
    expect(start.status).toBe(200);
    expect(start.body.data.startedAt).toBeTruthy();

    const done = await request(app).patch(`/api/deployments/${id}/status`).set(auth()).send({ status: 'success', notes: 'all green' });
    expect(done.status).toBe(200);
    expect(done.body.data.finishedAt).toBeTruthy();
    expect(done.body.data.durationMs).toBeGreaterThanOrEqual(0);

    const rollback = await request(app).patch(`/api/deployments/${id}/status`).set(auth()).send({ status: 'rolled_back' });
    expect(rollback.status).toBe(200);

    const terminal = await request(app).patch(`/api/deployments/${id}/status`).set(auth()).send({ status: 'success' });
    expect(terminal.status).toBe(422);
  });

  it('filters and paginates the list', async () => {
    await create({ version: 'v1', environment: 'dev' });
    await create({ version: 'v2', environment: 'production' });
    await create({ version: 'v3', environment: 'production' });

    const prod = await request(app).get('/api/deployments?environment=production').set(auth());
    expect(prod.body.data).toHaveLength(2);

    const paged = await request(app).get('/api/deployments?limit=2&page=2').set(auth());
    expect(paged.body.data).toHaveLength(1);
    expect(paged.body.meta).toMatchObject({ total: 3, pages: 2, page: 2 });

    const badQuery = await request(app).get('/api/deployments?limit=9999').set(auth());
    expect(badQuery.status).toBe(400);
  });

  it('computes dashboard stats', async () => {
    const a = (await create()).body.data._id;
    const b = (await create({ version: 'v2' })).body.data._id;
    await request(app).patch(`/api/deployments/${a}/status`).set(auth()).send({ status: 'in_progress' });
    await request(app).patch(`/api/deployments/${a}/status`).set(auth()).send({ status: 'success' });
    await request(app).patch(`/api/deployments/${b}/status`).set(auth()).send({ status: 'failed' });

    const res = await request(app).get('/api/deployments/stats').set(auth());
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ services: 1, totalDeployments: 2, successRate: 50 });
    expect(res.body.data.byStatus).toMatchObject({ success: 1, failed: 1 });
  });

  it('deleting a service cascades to its deployments', async () => {
    await create();
    await request(app).delete(`/api/services/${serviceId}`).set(auth());
    const res = await request(app).get('/api/deployments').set(auth());
    expect(res.body.data).toHaveLength(0);
  });
});
