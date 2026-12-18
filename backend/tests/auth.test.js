import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../src/models/User.js';
import { createApp } from '../src/app.js';
import { createAuthRouter } from '../src/routes/authRoutes.js';

const TEST_JWT_SECRET = 'test_only_jwt_secret_key_for_unit_tests';

function createInMemoryUserModel() {
  const records = [];
  let nextId = 1;

  function wrapDocument(record) {
    return {
      ...record,
      async comparePassword(candidatePassword) {
        return bcrypt.compare(candidatePassword, record.password);
      },
    };
  }

  return {
    _records: records,
    findOne(query) {
      const match = records.find((item) => item.email === query.email) || null;
      const result = match ? wrapDocument(match) : null;
      return {
        select() {
          return Promise.resolve(result);
        },
        then(resolve, reject) {
          return Promise.resolve(result).then(resolve, reject);
        },
      };
    },
    async findById(id) {
      const match = records.find((item) => item._id === String(id)) || null;
      return match ? wrapDocument(match) : null;
    },
    async create({ name, email, password }) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);
      const record = {
        _id: String(nextId++),
        name,
        email: email.toLowerCase(),
        password: hashedPassword,
        createdAt: new Date().toISOString(),
      };
      records.push(record);
      return wrapDocument(record);
    },
  };
}

describe('User Model Schema & Security', () => {
  it('validates required fields and email format', () => {
    const invalidUser = new User({ name: 'A', email: 'bad-email', password: '123' });
    const validation = invalidUser.validateSync();

    assert.ok(validation.errors.name);
    assert.ok(validation.errors.email);
    assert.ok(validation.errors.password);
  });

  it('strips password from toJSON serialization', () => {
    const user = new User({
      name: 'Jane Doe',
      email: 'jane@example.com',
      password: 'hashed_value_here',
    });

    const json = user.toJSON();
    assert.equal(json.password, undefined);
    assert.equal(json.email, 'jane@example.com');
  });
});

describe('Auth API Integration (In-Memory User Store)', () => {
  let server;
  let baseUrl;
  let userStore;

  before(async () => {
    userStore = createInMemoryUserModel();
    const authRouter = createAuthRouter({
      UserModel: userStore,
      isDbReady: () => true,
      jwtSecret: TEST_JWT_SECRET,
    });
    const app = createApp({ authRouter });

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('keeps GET /api/health working', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.status, 'ok');
  });

  it('registers a new user, hashes password, and returns JWT without password', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '  Alice Tester  ',
        email: 'Alice@Example.com',
        password: 'Password123',
      }),
    });

    const body = await res.json();
    assert.equal(res.status, 201);
    assert.equal(body.status, 'ok');
    assert.ok(body.token);
    assert.equal(body.user.name, 'Alice Tester');
    assert.equal(body.user.email, 'alice@example.com');
    assert.equal(body.user.password, undefined);

    const decoded = jwt.verify(body.token, TEST_JWT_SECRET);
    assert.equal(decoded.userId, body.user.id);

    const storedRecord = userStore._records[0];
    assert.notEqual(storedRecord.password, 'Password123');
    assert.equal(await bcrypt.compare('Password123', storedRecord.password), true);
  });

  it('rejects duplicate email registration with 409', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alice Duplicate',
        email: 'alice@example.com',
        password: 'Password123',
      }),
    });

    const body = await res.json();
    assert.equal(res.status, 409);
    assert.equal(body.status, 'error');
    assert.match(body.message, /already exists/i);
  });

  it('rejects invalid registration input with 400', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Al',
        email: 'not-an-email',
        password: '123',
      }),
    });

    const body = await res.json();
    assert.equal(res.status, 400);
    assert.equal(body.status, 'error');
  });

  it('logs in an existing user with valid credentials and returns JWT', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'alice@example.com',
        password: 'Password123',
      }),
    });

    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.status, 'ok');
    assert.ok(body.token);
    assert.equal(body.user.email, 'alice@example.com');
    assert.equal(body.user.password, undefined);
  });

  it('rejects incorrect password with 401', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'alice@example.com',
        password: 'WrongPassword',
      }),
    });

    const body = await res.json();
    assert.equal(res.status, 401);
    assert.equal(body.status, 'error');
  });

  it('allows protected GET /api/auth/me with valid JWT and attaches req.user', async () => {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'alice@example.com',
        password: 'Password123',
      }),
    });
    const { token } = await loginRes.json();

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const meBody = await meRes.json();

    assert.equal(meRes.status, 200);
    assert.equal(meBody.status, 'ok');
    assert.equal(meBody.user.email, 'alice@example.com');
    assert.equal(meBody.user.password, undefined);
  });

  it('rejects protected route when JWT is missing or invalid', async () => {
    const missingRes = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(missingRes.status, 401);

    const invalidRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: 'Bearer invalid.jwt.token' },
    });
    assert.equal(invalidRes.status, 401);
  });

  it('handles POST /api/auth/logout cleanly', async () => {
    const res = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
    });
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.status, 'ok');
  });
});
