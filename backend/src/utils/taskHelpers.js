import { TASK_PRIORITIES, TASK_STATUSES } from '../models/Task.js';

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function formatTaskResponse(task) {
  return {
    id: (task._id || task.id).toString(),
    title: task.title,
    description: task.description || '',
    priority: task.priority,
    dueDate: task.dueDate || null,
    status: task.status,
    user: (task.user?._id || task.user).toString(),
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  };
}

export function parseDueDateInput(value) {
  if (value === null || value === '') {
    return null;
  }

  // Treat YYYY-MM-DD date-only strings as end of that UTC day so tasks due today are not prematurely overdue.
  const normalizedInput =
    typeof value === 'string' && DATE_ONLY_REGEX.test(value.trim())
      ? `${value.trim()}T23:59:59.999Z`
      : value;

  const parsedDate = new Date(normalizedInput);
  if (Number.isNaN(parsedDate.getTime())) {
    return undefined;
  }
  return parsedDate;
}

export function isTaskOverdue(task, now = new Date()) {
  if (!task || task.status !== 'Pending' || !task.dueDate) {
    return false;
  }
  const dueTime = new Date(task.dueDate).getTime();
  return Number.isFinite(dueTime) && dueTime < now.getTime();
}

export function isTaskUpcoming(task, now = new Date()) {
  if (!task || task.status !== 'Pending' || !task.dueDate) {
    return false;
  }
  const dueTime = new Date(task.dueDate).getTime();
  return Number.isFinite(dueTime) && dueTime >= now.getTime();
}

export function computeTaskStats(tasks, now = new Date()) {
  const stats = {
    total: tasks.length,
    pending: 0,
    completed: 0,
    overdue: 0,
    upcoming: 0,
  };

  for (const task of tasks) {
    if (task.status === 'Completed') {
      stats.completed += 1;
      continue;
    }

    if (isTaskOverdue(task, now)) {
      stats.overdue += 1;
    } else {
      stats.pending += 1;
      if (isTaskUpcoming(task, now)) {
        stats.upcoming += 1;
      }
    }
  }

  return stats;
}

export function validateAndNormalizeTaskPayload(body, { isUpdate = false } = {}) {
  const payload = body && typeof body === 'object' ? body : {};
  const data = {};

  if (!isUpdate || Object.prototype.hasOwnProperty.call(payload, 'title')) {
    if (typeof payload.title !== 'string' || !payload.title.trim()) {
      return { error: 'Task title is required.' };
    }
    const trimmedTitle = payload.title.trim();
    if (trimmedTitle.length > 150) {
      return { error: 'Task title cannot exceed 150 characters.' };
    }
    data.title = trimmedTitle;
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'description')) {
    if (payload.description !== null && typeof payload.description !== 'string') {
      return { error: 'Description must be a string.' };
    }
    const trimmedDescription = (payload.description || '').trim();
    if (trimmedDescription.length > 1000) {
      return { error: 'Description cannot exceed 1000 characters.' };
    }
    data.description = trimmedDescription;
  } else if (!isUpdate) {
    data.description = '';
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'priority')) {
    if (!TASK_PRIORITIES.includes(payload.priority)) {
      return { error: 'Priority must be Low, Medium, or High.' };
    }
    data.priority = payload.priority;
  } else if (!isUpdate) {
    data.priority = 'Medium';
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'status')) {
    if (!TASK_STATUSES.includes(payload.status)) {
      return { error: 'Status must be Pending or Completed.' };
    }
    data.status = payload.status;
  } else if (!isUpdate) {
    data.status = 'Pending';
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'dueDate')) {
    const parsedDate = parseDueDateInput(payload.dueDate);
    if (parsedDate === undefined) {
      return { error: 'Please provide a valid due date.' };
    }
    data.dueDate = parsedDate;
  } else if (!isUpdate) {
    data.dueDate = null;
  }

  if (isUpdate && Object.keys(data).length === 0) {
    return { error: 'Provide at least one valid field to update.' };
  }

  return { data, error: null };
}
