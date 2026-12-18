const PRIORITY_RANK = {
  High: 3,
  Medium: 2,
  Low: 1,
};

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

export function computeDashboardStats(tasks, now = new Date()) {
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

export function filterTasksByCategory(tasks, filter, now = new Date()) {
  switch (filter) {
    case 'Pending':
      return tasks.filter(
        (task) => task.status === 'Pending' && !isTaskOverdue(task, now)
      );
    case 'Completed':
      return tasks.filter((task) => task.status === 'Completed');
    case 'Overdue':
      return tasks.filter((task) => isTaskOverdue(task, now));
    case 'Upcoming':
      return tasks.filter((task) => isTaskUpcoming(task, now));
    case 'All':
    default:
      return tasks;
  }
}

export function searchTasks(tasks, query) {
  const normalizedQuery = (query || '').trim().toLowerCase();
  if (!normalizedQuery) return tasks;

  return tasks.filter((task) => {
    const title = (task.title || '').toLowerCase();
    const description = (task.description || '').toLowerCase();
    return (
      title.includes(normalizedQuery) || description.includes(normalizedQuery)
    );
  });
}

export function sortTasks(tasks, sortBy) {
  const copy = [...tasks];

  if (sortBy === 'due_asc') {
    return copy.sort((a, b) => {
      if (!a.dueDate && !b.dueDate) {
        return new Date(b.createdAt) - new Date(a.createdAt);
      }
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
    });
  }

  if (sortBy === 'priority_desc') {
    return copy.sort((a, b) => {
      const rankDiff =
        (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0);
      if (rankDiff !== 0) return rankDiff;
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  }

  // Default: 'created_desc' (Recently created)
  return copy.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function getVisibleTasks(
  tasks,
  { filter = 'All', searchQuery = '', sortBy = 'created_desc', now = new Date() } = {}
) {
  const filtered = filterTasksByCategory(tasks, filter, now);
  const searched = searchTasks(filtered, searchQuery);
  return sortTasks(searched, sortBy);
}

export function getUpcomingTasks(tasks, now = new Date()) {
  const upcoming = tasks.filter((task) => isTaskUpcoming(task, now));
  return sortTasks(upcoming, 'due_asc');
}

export function formatDueDate(dueDate) {
  if (!dueDate) return 'No due date';
  const parsed = new Date(dueDate);
  if (Number.isNaN(parsed.getTime())) return 'No due date';

  return parsed.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
