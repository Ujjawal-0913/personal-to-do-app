import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import Task from '../src/models/Task.js';
import { createApp } from '../src/app.js';
import { createAuthRouter } from '../src/routes/authRoutes.js';
import { createTaskRouter } from '../src/routes/taskRoutes.js';

const TEST_JWT_SECRET = 'test_only_jwt_secret_for_task_tests';

function createInMemoryUserModel() {
  const records = [];

  function wrap(record) {
    return {
      ...record,
      async comparePassword(candidate) {
        return bcrypt.compare(candidate, record.password);
      },
    };
  }

  return {
    findOne(query) {
      const match = records.find((u) => u.email === query.email) || null;
      const wrapped = match ? wrap(match) : null;
      return {
        select() {
          return Promise.resolve(wrapped);
        },
        then(resolve, reject) {
          return Promise.resolve(wrapped).then(resolve, reject);
        },
      };
    },
    async findById(id) {
      const match = records.find((u) => u._id === String(id)) || null;
      return match ? wrap(match) : null;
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
      return wrap(record);
    },
  };
}

function createInMemoryTaskModel() {
  const records = [];

  return {
    _records: records,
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
      records.push(record);
      return { ...record };
    },
    find(query) {
      const matches = records
        .filter((item) => item.user === String(query.user))
        .map((item) => ({ ...item }));
      return {
        sort() {
          return Promise.resolve(
            [...matches].sort(
              (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
            )
          );
        },
      };
    },
    async findOne(query) {
      const match = records.find(
        (item) => item._id === String(query._id) && item.user === String(query.user)
      );
      return match ? { ...match } : null;
    },
    async findOneAndUpdate(query, update) {
      const index = records.findIndex(
        (item) => item._id === String(query._id) && item.user === String(query.user)
      );
      if (index === -1) return null;

      records[index] = {
        ...records[index],
        ...(update.$set || {}),
        updatedAt: new Date().toISOString(),
      };
      return { ...records[index] };
    },
    async findOneAndDelete(query) {
      const index = records.findIndex(
        (item) => item._id === String(query._id) && item.user === String(query.user)
      );
      if (index === -1) return null;

      const [removed] = records.splice(index, 1);
      return { ...removed };
    },
  };
}

describe('Task Model Schema Validation', () => {
  it('requires title and user, and enforces priority and status enums', () => {
    const invalidTask = new Task({
      title: '',
      priority: 'Urgent',
      status: 'Archived',
    });

    const validation = invalidTask.validateSync();
    assert.ok(validation.errors.title);
    assert.ok(validation.errors.user);
    assert.ok(validation.errors.priority);
    assert.ok(validation.errors.status);
  });

  it('applies expected defaults for valid tasks', () => {
    const validTask = new Task({
      title: 'Write unit tests',
      user: new mongoose.Types.ObjectId(),
    });

    const validation = validTask.validateSync();
    assert.equal(validation, undefined);
    assert.equal(validTask.priority, 'Medium');
    assert.equal(validTask.status, 'Pending');
    assert.equal(validTask.description, '');
    assert.equal(validTask.dueDate, null);
  });
});

describe('Task API CRUD, Status Transitions, and Ownership Isolation', () => {
  let server;
  let baseUrl;
  let userAToken;
  let userAId;
  let userBToken;
  let userBId;
  let createdTaskId;

  before(async () => {
    const UserModel = createInMemoryUserModel();
    const TaskModel = createInMemoryTaskModel();
    const isDbReady = () => true;

    const authRouter = createAuthRouter({
      UserModel,
      isDbReady,
      jwtSecret: TEST_JWT_SECRET,
    });
    const taskRouter = createTaskRouter({
      UserModel,
      TaskModel,
      isDbReady,
      isValidObjectId: mongoose.isValidObjectId,
      jwtSecret: TEST_JWT_SECRET,
    });

    const app = createApp({ authRouter, taskRouter });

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
        name: 'User A',
        email: 'usera@example.com',
        password: 'PasswordA1',
      }),
    });
    const bodyA = await regA.json();
    userAToken = bodyA.token;
    userAId = bodyA.user.id;

    const regB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'User B',
        email: 'userb@example.com',
        password: 'PasswordB1',
      }),
    });
    const bodyB = await regB.json();
    userBToken = bodyB.token;
    userBId = bodyB.user.id;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('rejects unauthorized task requests without a valid JWT', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();
    const endpoints = [
      ['POST', '/api/tasks'],
      ['GET', '/api/tasks'],
      ['GET', `/api/tasks/${fakeId}`],
      ['PUT', `/api/tasks/${fakeId}`],
      ['DELETE', `/api/tasks/${fakeId}`],
      ['PATCH', `/api/tasks/${fakeId}/complete`],
      ['PATCH', `/api/tasks/${fakeId}/reopen`],
    ];

    for (const [method, path] of endpoints) {
      const res = await fetch(`${baseUrl}${path}`, { method });
      assert.equal(res.status, 401, `Expected 401 for ${method} ${path}`);
    }
  });

  it('creates a task for User A and ignores spoofed userId in request body', async () => {
    const res = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userAToken}`,
      },
      body: JSON.stringify({
        title: 'Finish Phase 4',
        description: 'Implement Task CRUD with ownership checks',
        priority: 'High',
        dueDate: '2026-12-25',
        user: userBId,
        userId: userBId,
      }),
    });

    const body = await res.json();
    assert.equal(res.status, 201);
    assert.equal(body.status, 'ok');
    assert.equal(body.task.title, 'Finish Phase 4');
    assert.equal(body.task.priority, 'High');
    assert.equal(body.task.status, 'Pending');
    assert.equal(body.task.user, userAId);
    createdTaskId = body.task.id;
  });

  it('validates task payload and invalid task IDs', async () => {
    const badPayloadRes = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userAToken}`,
      },
      body: JSON.stringify({ title: '   ', priority: 'Invalid' }),
    });
    assert.equal(badPayloadRes.status, 400);

    const badIdRes = await fetch(`${baseUrl}/api/tasks/not-a-valid-object-id`, {
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    assert.equal(badIdRes.status, 400);

    const missingId = new mongoose.Types.ObjectId().toString();
    const notFoundRes = await fetch(`${baseUrl}/api/tasks/${missingId}`, {
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    assert.equal(notFoundRes.status, 404);
  });

  it('allows User A to list, read, update, complete, and reopen their own task', async () => {
    const listRes = await fetch(`${baseUrl}/api/tasks`, {
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    const listBody = await listRes.json();
    assert.equal(listRes.status, 200);
    assert.equal(listBody.count, 1);
    assert.equal(listBody.tasks[0].id, createdTaskId);

    const getRes = await fetch(`${baseUrl}/api/tasks/${createdTaskId}`, {
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    assert.equal(getRes.status, 200);

    const updateRes = await fetch(`${baseUrl}/api/tasks/${createdTaskId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userAToken}`,
      },
      body: JSON.stringify({
        title: 'Finish Phase 4 Updated',
        priority: 'Medium',
      }),
    });
    const updateBody = await updateRes.json();
    assert.equal(updateRes.status, 200);
    assert.equal(updateBody.task.title, 'Finish Phase 4 Updated');
    assert.equal(updateBody.task.priority, 'Medium');

    const completeRes = await fetch(
      `${baseUrl}/api/tasks/${createdTaskId}/complete`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${userAToken}` },
      }
    );
    const completeBody = await completeRes.json();
    assert.equal(completeRes.status, 200);
    assert.equal(completeBody.task.status, 'Completed');

    const reopenRes = await fetch(
      `${baseUrl}/api/tasks/${createdTaskId}/reopen`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${userAToken}` },
      }
    );
    const reopenBody = await reopenRes.json();
    assert.equal(reopenRes.status, 200);
    assert.equal(reopenBody.task.status, 'Pending');
  });

  it('prevents User B from listing, reading, editing, completing, reopening, or deleting User A tasks', async () => {
    const listB = await fetch(`${baseUrl}/api/tasks`, {
      headers: { Authorization: `Bearer ${userBToken}` },
    });
    const listBBody = await listB.json();
    assert.equal(listB.status, 200);
    assert.equal(listBBody.count, 0);

    const readRes = await fetch(`${baseUrl}/api/tasks/${createdTaskId}`, {
      headers: { Authorization: `Bearer ${userBToken}` },
    });
    assert.equal(readRes.status, 404);

    const updateRes = await fetch(`${baseUrl}/api/tasks/${createdTaskId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userBToken}`,
      },
      body: JSON.stringify({ title: 'Hijacked Title' }),
    });
    assert.equal(updateRes.status, 404);

    const completeRes = await fetch(
      `${baseUrl}/api/tasks/${createdTaskId}/complete`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${userBToken}` },
      }
    );
    assert.equal(completeRes.status, 404);

    const reopenRes = await fetch(
      `${baseUrl}/api/tasks/${createdTaskId}/reopen`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${userBToken}` },
      }
    );
    assert.equal(reopenRes.status, 404);

    const deleteRes = await fetch(`${baseUrl}/api/tasks/${createdTaskId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${userBToken}` },
    });
    assert.equal(deleteRes.status, 404);

    // Verify User A's task is completely untouched
    const verifyA = await fetch(`${baseUrl}/api/tasks/${createdTaskId}`, {
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    const verifyABody = await verifyA.json();
    assert.equal(verifyA.status, 200);
    assert.equal(verifyABody.task.title, 'Finish Phase 4 Updated');
    assert.equal(verifyABody.task.status, 'Pending');
  });

  it('allows User A to delete their own task and returns 404 afterward', async () => {
    const deleteRes = await fetch(`${baseUrl}/api/tasks/${createdTaskId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    assert.equal(deleteRes.status, 200);

    const afterDeleteRes = await fetch(`${baseUrl}/api/tasks/${createdTaskId}`, {
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    assert.equal(afterDeleteRes.status, 404);
  });

  it('computes accurate user-specific dashboard stats via GET /api/tasks/stats and updates on status changes', async () => {
    const unauthStats = await fetch(`${baseUrl}/api/tasks/stats`);
    assert.equal(unauthStats.status, 401);

    const pastIso = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    const futureIso = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();

    const createForA = (payload) =>
      fetch(`${baseUrl}/api/tasks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userAToken}`,
        },
        body: JSON.stringify(payload),
      }).then((r) => r.json());

    // 1. Pending without due date (counted in total & pending, NOT overdue or upcoming)
    await createForA({ title: 'No due date task', priority: 'Low' });
    // 2. Pending overdue task
    const overdueCreated = await createForA({
      title: 'Overdue task',
      priority: 'High',
      dueDate: pastIso,
    });
    // 3. Pending upcoming task
    await createForA({
      title: 'Upcoming task',
      priority: 'Medium',
      dueDate: futureIso,
    });

    const statsARes1 = await fetch(`${baseUrl}/api/tasks/stats`, {
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    const statsABody1 = await statsARes1.json();
    assert.equal(statsARes1.status, 200);
    assert.deepEqual(statsABody1.stats, {
      total: 3,
      pending: 2,
      completed: 0,
      overdue: 1,
      upcoming: 1,
    });

    // Verify User B's stats remain completely isolated (all zeroes)
    const statsBRes = await fetch(`${baseUrl}/api/tasks/stats`, {
      headers: { Authorization: `Bearer ${userBToken}` },
    });
    const statsBBody = await statsBRes.json();
    assert.equal(statsBRes.status, 200);
    assert.deepEqual(statsBBody.stats, {
      total: 0,
      pending: 0,
      completed: 0,
      overdue: 0,
      upcoming: 0,
    });

    // Complete the overdue task -> overdue drops to 0, completed increases to 1
    await fetch(`${baseUrl}/api/tasks/${overdueCreated.task.id}/complete`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${userAToken}` },
    });

    const statsARes2 = await fetch(`${baseUrl}/api/tasks/stats`, {
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    const statsABody2 = await statsARes2.json();
    assert.deepEqual(statsABody2.stats, {
      total: 3,
      pending: 2,
      completed: 1,
      overdue: 0,
      upcoming: 1,
    });
  });
});
