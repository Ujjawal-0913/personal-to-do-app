import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDashboardStats,
  filterTasksByCategory,
  formatDueDate,
  getUpcomingTasks,
  getVisibleTasks,
  searchTasks,
  sortTasks,
} from '../src/utils/taskUtils.js';

const NOW = new Date('2026-12-18T12:00:00.000Z');

const SAMPLE_TASKS = [
  {
    id: 't1',
    title: 'Prepare Internship Report',
    description: 'Summarize Phase 5 dashboard progress',
    priority: 'High',
    status: 'Pending',
    dueDate: '2026-12-17T23:59:59.999Z', // Overdue
    createdAt: '2026-12-15T10:00:00.000Z',
  },
  {
    id: 't2',
    title: 'Submit Weekly Demo',
    description: 'Record walkthrough video',
    priority: 'Medium',
    status: 'Pending',
    dueDate: '2026-12-20T23:59:59.999Z', // Upcoming
    createdAt: '2026-12-16T10:00:00.000Z',
  },
  {
    id: 't3',
    title: 'Clean up Backlog Notes',
    description: 'Organize ideas without deadline',
    priority: 'Low',
    status: 'Pending',
    dueDate: null, // Pending, neither overdue nor upcoming
    createdAt: '2026-12-18T09:00:00.000Z',
  },
  {
    id: 't4',
    title: 'Verify Auth Flow',
    description: 'Checked login and registration',
    priority: 'High',
    status: 'Completed',
    dueDate: '2026-12-16T23:59:59.999Z', // Completed, never overdue
    createdAt: '2026-12-14T10:00:00.000Z',
  },
  {
    id: 't5',
    title: 'Deploy Preview',
    description: 'Verify production bundle',
    priority: 'High',
    status: 'Pending',
    dueDate: '2026-12-19T23:59:59.999Z', // Upcoming (earlier than t2)
    createdAt: '2026-12-17T10:00:00.000Z',
  },
];

describe('Dashboard Statistics & Status Classification', () => {
  it('computes Total, Pending, Completed, Overdue, and Upcoming counts accurately', () => {
    const stats = computeDashboardStats(SAMPLE_TASKS, NOW);
    assert.deepEqual(stats, {
      total: 5,
      pending: 3, // t2, t3, t5 (excludes overdue t1)
      completed: 1, // t4
      overdue: 1, // t1
      upcoming: 2, // t2, t5 (excludes undated t3 and overdue t1)
    });
  });

  it('updates statistics immediately when a task status changes', () => {
    const updatedTasks = SAMPLE_TASKS.map((task) =>
      task.id === 't1' ? { ...task, status: 'Completed' } : task
    );
    const stats = computeDashboardStats(updatedTasks, NOW);
    assert.deepEqual(stats, {
      total: 5,
      pending: 3,
      completed: 2,
      overdue: 0,
      upcoming: 2,
    });
  });
});

describe('Dashboard Filtering, Search, Sorting, and Upcoming List', () => {
  it('filters tasks accurately for every category', () => {
    assert.deepEqual(
      filterTasksByCategory(SAMPLE_TASKS, 'All', NOW).map((t) => t.id),
      ['t1', 't2', 't3', 't4', 't5']
    );
    assert.deepEqual(
      filterTasksByCategory(SAMPLE_TASKS, 'Pending', NOW).map((t) => t.id),
      ['t2', 't3', 't5']
    );
    assert.deepEqual(
      filterTasksByCategory(SAMPLE_TASKS, 'Completed', NOW).map((t) => t.id),
      ['t4']
    );
    assert.deepEqual(
      filterTasksByCategory(SAMPLE_TASKS, 'Overdue', NOW).map((t) => t.id),
      ['t1']
    );
    assert.deepEqual(
      filterTasksByCategory(SAMPLE_TASKS, 'Upcoming', NOW).map((t) => t.id),
      ['t2', 't5']
    );
  });

  it('searches dynamically by title and description (case-insensitive)', () => {
    assert.deepEqual(
      searchTasks(SAMPLE_TASKS, 'internship').map((t) => t.id),
      ['t1']
    );
    assert.deepEqual(
      searchTasks(SAMPLE_TASKS, 'VIDEO').map((t) => t.id),
      ['t2']
    );
    assert.deepEqual(searchTasks(SAMPLE_TASKS, 'nonexistent'), []);
  });

  it('sorts by recently created, due date, and priority', () => {
    assert.deepEqual(
      sortTasks(SAMPLE_TASKS, 'created_desc').map((t) => t.id),
      ['t3', 't5', 't2', 't1', 't4']
    );

    assert.deepEqual(
      sortTasks(SAMPLE_TASKS, 'due_asc').map((t) => t.id),
      ['t4', 't1', 't5', 't2', 't3']
    );

    assert.deepEqual(
      sortTasks(SAMPLE_TASKS, 'priority_desc').map((t) => t.id),
      ['t5', 't1', 't4', 't2', 't3']
    );
  });

  it('combines filter, search, and sort cleanly via getVisibleTasks', () => {
    const visible = getVisibleTasks(SAMPLE_TASKS, {
      filter: 'Upcoming',
      searchQuery: 'deploy',
      sortBy: 'due_asc',
      now: NOW,
    });
    assert.deepEqual(
      visible.map((t) => t.id),
      ['t5']
    );
  });

  it('returns upcoming tasks ordered by earliest due date', () => {
    assert.deepEqual(
      getUpcomingTasks(SAMPLE_TASKS, NOW).map((t) => t.id),
      ['t5', 't2']
    );
  });

  it('formats missing, invalid, and valid due date/time values cleanly', () => {
    assert.equal(formatDueDate(null), 'No due date');
    assert.equal(formatDueDate('not-a-date'), 'No due date');
    const formatted = formatDueDate('2026-12-20T14:30:00.000Z');
    assert.ok(formatted.includes('2026'));
  });
});
