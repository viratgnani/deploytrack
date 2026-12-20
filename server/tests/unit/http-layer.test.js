// Tests that exercise the HTTP layer WITHOUT a database:
// validation, auth guards, 404s and error shape.
const request = require('supertest');
const jwt = require('jsonwebtoken');
const createApp = require('../../src/app');
const env = require('../../src/config/env');
const { TRANSITIONS } = require('../../src/models/Deployment');

const app = createApp();

describe('health', () => {
  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ success: true, status: 'ok' });
  });
});

describe('validation (no DB needed)', () => {
  it('rejects registration with bad email and short password', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'A', email: 'nope', password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    const paths = res.body.details.map((d) => d.path);
    expect(paths).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });

  it('rejects login with missing fields', async () => {
    const res = await request(app).post('/api/auth/login').send({});
    expect(res.status).toBe(400);
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{bad json');
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/malformed/i);
  });
});

describe('auth guard', () => {
  it('401 without token', async () => {
    const res = await request(app).get('/api/services');
    expect(res.status).toBe(401);
  });

  it('401 with garbage token', async () => {
    const res = await request(app).get('/api/services').set('Authorization', 'Bearer garbage');
    expect(res.status).toBe(401);
  });

  it('401 with token signed by a different secret', async () => {
    const token = jwt.sign({ sub: '507f1f77bcf86cd799439011' }, 'wrong-secret');
    const res = await request(app).get('/api/deployments').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
  });
});

describe('not found', () => {
  it('returns JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});

describe('deployment status machine', () => {
  it('only allows forward transitions', () => {
    expect(TRANSITIONS.pending).toEqual(['in_progress', 'failed']);
    expect(TRANSITIONS.success).toEqual(['rolled_back']);
    expect(TRANSITIONS.failed).toEqual([]);
    expect(TRANSITIONS.rolled_back).toEqual([]);
  });
});

describe('config', () => {
  it('exposes a jwt secret', () => {
    expect(typeof env.jwtSecret).toBe('string');
  });
});
