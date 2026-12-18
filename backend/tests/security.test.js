import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { createAuthRouter } from '../src/routes/authRoutes.js';
import { createTaskRouter } from '../src/routes/taskRoutes.js';
import { createUserRouter } from '../src/routes/userRoutes.js';

const TEST_JWT_SECRET = 'phase7_security_audit_test_secret';

function createSharedStores() {
  const users = [];
  const tasks = [];

  function wrapUser(record, { includePassword = false } = {}) {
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
        return wrapUser(record);
      },
    };
    if (includePassword) doc.password = record.password;
    return doc;
  }

  const UserModel = {
    findOne(query) {
      const match = users.find((u) => u.email === query.email) || null;
      return {
        select(fields) {
          const includePassword =
            typeof fields === 'string' && fields.includes('+password');
          return Promise.resolve(
            match ? wrapUser(match, { includePassword }) : null
          );
        },
        then(resolve, reject) {
          return Promise.resolve(match ? wrapUser(match) : null).then(
            resolve,
            reject
          );
        },
      };
    },
    findById(id) {
      const match = users.find((u) => u._id === String(id)) || null;
      return {
        select(fields) {
          const includePassword =
            typeof fields === 'string' && fields.includes('+password');
          return Promise.resolve(
            match ? wrapUser(match, { includePassword }) : null
          );
        },
        then(resolve, reject) {
          return Promise.resolve(match ? wrapUser(match) : null).then(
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
      users.push(record);
      return wrapUser(record);
    },
  };

  const TaskModel = {
    async create(payload) {
      const now = new Date().toISOString();
      const record = {
        _id: new mongoose.Types.ObjectId().toString(),
        title: payload.title,
        description: payload.description || '',
        priority: payload.priority || 'Medium',
        dueDate: payload.dueDate || null,
        status: payload.status || 'Pending',
        user: String(payload.user),
        createdAt: now,
        updatedAt: now,
      };
      tasks.push(record);
      return { ...record };
    },
    find(query) {
      const matches = tasks
        .filter((item) => item.user === String(query.user))
        .map((item) => ({ ...item }));
      return {
        sort() {
          return Promise.resolve(matches);
        },
      };
    },
    async findOne(query) {
      const match = tasks.find(
        (item) => item._id === String(query._id) && item.user === String(query.user)
      );
      return match ? { ...match } : null;
    },
    async findOneAndUpdate(query, update) {
      const index = tasks.findIndex(
        (item) => item._id === String(query._id) && item.user === String(query.user)
      );
      if (index === -1) return null;
      tasks[index] = {
        ...tasks[index],
        ...(update.$set || {}),
        updatedAt: new Date().toISOString(),
      };
      return { ...tasks[index] };
    },
    async findOneAndDelete(query) {
      const index = tasks.findIndex(
        (item) => item._id === String(query._id) && item.user === String(query.user)
      );
      if (index === -1) return null;
      const [removed] = tasks.splice(index, 1);
      return { ...removed };
    },
  };

  return { UserModel, TaskModel };
}

describe('Phase 7 Security Audit & Edge-Case Verification', () => {
  let server;
  let baseUrl;
  let userA;
  let userB;

  before(async () => {
    const { UserModel, TaskModel } = createSharedStores();
    const isDbReady = () => true;

    const app = createApp({
      authRouter: createAuthRouter({
        UserModel,
        isDbReady,
        jwtSecret: TEST_JWT_SECRET,
      }),
      taskRouter: createTaskRouter({
        UserModel,
        TaskModel,
        isDbReady,
        isValidObjectId: mongoose.isValidObjectId,
        jwtSecret: TEST_JWT_SECRET,
      }),
      userRouter: createUserRouter({
        UserModel,
        isDbReady,
        jwtSecret: TEST_JWT_SECRET,
      }),
    });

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
        name: 'Audit User A',
        email: 'audit-a@example.com',
        password: 'StrongPasswordA1',
      }),
    });
    userA = await regA.json();

    const regB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Audit User B',
        email: 'audit-b@example.com',
        password: 'StrongPasswordB1',
      }),
    });
    userB = await regB.json();
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('sets security headers and hides x-powered-by', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
  });

  it('handles malformed JSON safely with 400 and no stack trace', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"email": "broken',
    });
    const body = await res.json();

    assert.equal(res.status, 400);
    assert.equal(body.status, 'error');
    assert.equal(body.message, 'Invalid JSON payload.');
    assert.equal(body.stack, undefined);
  });

  it('rejects expired and wrong-secret JWT tokens', async () => {
    const expiredToken = jwt.sign(
      { userId: userA.user.id },
      TEST_JWT_SECRET,
      { expiresIn: -10 }
    );
    const wrongSecretToken = jwt.sign(
      { userId: userA.user.id },
      'wrong_secret'
    );

    const expiredRes = await fetch(`${baseUrl}/api/tasks`, {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    assert.equal(expiredRes.status, 401);

    const wrongRes = await fetch(`${baseUrl}/api/users/profile`, {
      headers: { Authorization: `Bearer ${wrongSecretToken}` },
    });
    assert.equal(wrongRes.status, 401);
  });

  it('rejects whitespace-only passwords on register and change-password', async () => {
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Spaces User',
        email: 'spaces@example.com',
        password: '      ',
      }),
    });
    assert.equal(regRes.status, 400);

    const changeRes = await fetch(`${baseUrl}/api/users/change-password`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userA.token}`,
      },
      body: JSON.stringify({
        currentPassword: 'StrongPasswordA1',
        newPassword: '      ',
        confirmNewPassword: '      ',
      }),
    });
    assert.equal(changeRes.status, 400);
  });

  it('validates invalid due dates, normalizes YYYY-MM-DD, and supports clearing due dates', async () => {
    const badDateRes = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userA.token}`,
      },
      body: JSON.stringify({
        title: 'Bad date task',
        dueDate: 'not-a-real-date',
      }),
    });
    assert.equal(badDateRes.status, 400);

    const createRes = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userA.token}`,
      },
      body: JSON.stringify({
        title: 'Date normalization check',
        dueDate: '2026-12-25',
      }),
    });
    const created = await createRes.json();
    assert.equal(createRes.status, 201);
    assert.equal(
      new Date(created.task.dueDate).toISOString(),
      '2026-12-25T23:59:59.999Z'
    );

    const clearRes = await fetch(`${baseUrl}/api/tasks/${created.task.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userA.token}`,
      },
      body: JSON.stringify({ dueDate: null }),
    });
    const cleared = await clearRes.json();
    assert.equal(clearRes.status, 200);
    assert.equal(cleared.task.dueDate, null);
  });

  it('enforces bidirectional ownership isolation between User A and User B', async () => {
    const taskBRes = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userB.token}`,
      },
      body: JSON.stringify({
        title: 'User B Confidential Task',
        priority: 'High',
      }),
    });
    const taskB = await taskBRes.json();
    assert.equal(taskBRes.status, 201);

    // User A cannot view User B's task in list or by ID
    const listARes = await fetch(`${baseUrl}/api/tasks`, {
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    const listA = await listARes.json();
    assert.equal(
      listA.tasks.some((t) => t.id === taskB.task.id),
      false
    );

    const getRes = await fetch(`${baseUrl}/api/tasks/${taskB.task.id}`, {
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    assert.equal(getRes.status, 404);

    // User A cannot edit, complete, reopen, or delete User B's task
    const putRes = await fetch(`${baseUrl}/api/tasks/${taskB.task.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userA.token}`,
      },
      body: JSON.stringify({ title: 'Tampered' }),
    });
    assert.equal(putRes.status, 404);

    const completeRes = await fetch(
      `${baseUrl}/api/tasks/${taskB.task.id}/complete`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${userA.token}` },
      }
    );
    assert.equal(completeRes.status, 404);

    const reopenRes = await fetch(
      `${baseUrl}/api/tasks/${taskB.task.id}/reopen`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${userA.token}` },
      }
    );
    assert.equal(reopenRes.status, 404);

    const deleteRes = await fetch(`${baseUrl}/api/tasks/${taskB.task.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    assert.equal(deleteRes.status, 404);
  });
});
