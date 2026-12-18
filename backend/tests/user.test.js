import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { createAuthRouter } from '../src/routes/authRoutes.js';
import { createUserRouter } from '../src/routes/userRoutes.js';

const TEST_JWT_SECRET = 'test_only_jwt_secret_for_user_profile_tests';

function createInMemoryUserModel() {
  const records = [];

  function wrapDocument(record, { includePassword = false } = {}) {
    const doc = {
      _id: record._id,
      name: record.name,
      email: record.email,
      createdAt: record.createdAt,
      async comparePassword(candidate) {
        return bcrypt.compare(candidate, record.password);
      },
      async save() {
        record.name = doc.name;
        record.email = doc.email.toLowerCase();
        if (doc.password && doc.password !== record.password) {
          const salt = await bcrypt.genSalt(10);
          record.password = await bcrypt.hash(doc.password, salt);
        }
        return wrapDocument(record);
      },
    };

    if (includePassword) {
      doc.password = record.password;
    }

    return doc;
  }

  return {
    _records: records,
    findOne(query) {
      const match = records.find((u) => u.email === query.email) || null;
      return {
        select(fields) {
          const includePassword =
            typeof fields === 'string' && fields.includes('+password');
          return Promise.resolve(
            match ? wrapDocument(match, { includePassword }) : null
          );
        },
        then(resolve, reject) {
          return Promise.resolve(match ? wrapDocument(match) : null).then(
            resolve,
            reject
          );
        },
      };
    },
    findById(id) {
      const match = records.find((u) => u._id === String(id)) || null;
      return {
        select(fields) {
          const includePassword =
            typeof fields === 'string' && fields.includes('+password');
          return Promise.resolve(
            match ? wrapDocument(match, { includePassword }) : null
          );
        },
        then(resolve, reject) {
          return Promise.resolve(match ? wrapDocument(match) : null).then(
            resolve,
            reject
          );
        },
      };
    },
    async create({ name, email, password }) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);
      const record = {
        _id: new mongoose.Types.ObjectId().toString(),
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

describe('User Profile & Password Change API', () => {
  let server;
  let baseUrl;
  let userStore;
  let userAToken;
  let userAId;
  let userBEmail;

  before(async () => {
    userStore = createInMemoryUserModel();
    const isDbReady = () => true;

    const authRouter = createAuthRouter({
      UserModel: userStore,
      isDbReady,
      jwtSecret: TEST_JWT_SECRET,
    });
    const userRouter = createUserRouter({
      UserModel: userStore,
      isDbReady,
      jwtSecret: TEST_JWT_SECRET,
    });

    const app = createApp({ authRouter, userRouter });

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    const regA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alice Original',
        email: 'alice.profile@example.com',
        password: 'OldPassword123',
      }),
    });
    const bodyA = await regA.json();
    userAToken = bodyA.token;
    userAId = bodyA.user.id;

    const regB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Bob User',
        email: 'bob.profile@example.com',
        password: 'BobPassword123',
      }),
    });
    const bodyB = await regB.json();
    userBEmail = bodyB.user.email;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('rejects unauthorized profile requests without a valid JWT', async () => {
    const getRes = await fetch(`${baseUrl}/api/users/profile`);
    assert.equal(getRes.status, 401);

    const putRes = await fetch(`${baseUrl}/api/users/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Hacker' }),
    });
    assert.equal(putRes.status, 401);

    const patchRes = await fetch(`${baseUrl}/api/users/change-password`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        currentPassword: 'OldPassword123',
        newPassword: 'NewPassword123',
      }),
    });
    assert.equal(patchRes.status, 401);
  });

  it('retrieves authenticated user profile without exposing password', async () => {
    const res = await fetch(`${baseUrl}/api/users/profile`, {
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.status, 'ok');
    assert.equal(body.user.id, userAId);
    assert.equal(body.user.name, 'Alice Original');
    assert.equal(body.user.email, 'alice.profile@example.com');
    assert.ok(body.user.createdAt);
    assert.equal(body.user.password, undefined);
  });

  it('updates authenticated user name and email while preserving identity', async () => {
    const res = await fetch(`${baseUrl}/api/users/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userAToken}`,
      },
      body: JSON.stringify({
        id: 'spoofed-id',
        name: '  Alice Updated  ',
        email: 'Alice.Updated@Example.com',
      }),
    });
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.user.id, userAId);
    assert.equal(body.user.name, 'Alice Updated');
    assert.equal(body.user.email, 'alice.updated@example.com');
    assert.equal(body.user.password, undefined);
  });

  it('rejects duplicate email when updating profile with another user email', async () => {
    const res = await fetch(`${baseUrl}/api/users/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userAToken}`,
      },
      body: JSON.stringify({
        name: 'Alice Updated',
        email: userBEmail,
      }),
    });
    const body = await res.json();

    assert.equal(res.status, 409);
    assert.match(body.message, /already exists/i);
  });

  it('rejects password change when current password is incorrect', async () => {
    const res = await fetch(`${baseUrl}/api/users/change-password`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userAToken}`,
      },
      body: JSON.stringify({
        currentPassword: 'WrongCurrentPassword',
        newPassword: 'NewPassword456',
        confirmNewPassword: 'NewPassword456',
      }),
    });
    const body = await res.json();

    assert.equal(res.status, 401);
    assert.match(body.message, /incorrect/i);
  });

  it('changes password, hashes it, rejects old password login, and allows new password login', async () => {
    const changeRes = await fetch(`${baseUrl}/api/users/change-password`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userAToken}`,
      },
      body: JSON.stringify({
        currentPassword: 'OldPassword123',
        newPassword: 'NewPassword456',
        confirmNewPassword: 'NewPassword456',
      }),
    });
    const changeBody = await changeRes.json();

    assert.equal(changeRes.status, 200);
    assert.equal(changeBody.status, 'ok');
    assert.equal(changeBody.password, undefined);

    const storedUser = userStore._records.find((u) => u._id === userAId);
    assert.notEqual(storedUser.password, 'NewPassword456');
    assert.equal(await bcrypt.compare('NewPassword456', storedUser.password), true);

    const oldLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'alice.updated@example.com',
        password: 'OldPassword123',
      }),
    });
    assert.equal(oldLoginRes.status, 401);

    const newLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'alice.updated@example.com',
        password: 'NewPassword456',
      }),
    });
    const newLoginBody = await newLoginRes.json();
    assert.equal(newLoginRes.status, 200);
    assert.ok(newLoginBody.token);
  });
});
