import { useEffect, useMemo, useState } from 'react';
import AppHeader from '../components/AppHeader';
import TaskCard from '../components/TaskCard';
import TaskForm from '../components/TaskForm';
import { useAuth } from '../hooks/useAuth';
import {
  completeTask,
  createTask,
  deleteTask,
  fetchTasks,
  reopenTask,
  updateTask,
} from '../services/api';
import {
  computeDashboardStats,
  formatDueDate,
  getUpcomingTasks,
  getVisibleTasks,
} from '../utils/taskUtils';

const FILTER_OPTIONS = [
  { key: 'All', label: 'All Tasks' },
  { key: 'Pending', label: 'Pending' },
  { key: 'Completed', label: 'Completed' },
  { key: 'Overdue', label: 'Overdue' },
  { key: 'Upcoming', label: 'Upcoming' },
];

const SORT_OPTIONS = [
  { value: 'created_desc', label: 'Recently created' },
  { value: 'due_asc', label: 'Due date (earliest)' },
  { value: 'priority_desc', label: 'Priority (High to Low)' },
];

export default function DashboardPage() {
  const { user, token } = useAuth();

  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('created_desc');
  const [isLoadingTasks, setIsLoadingTasks] = useState(() => Boolean(token));
  const [isCreating, setIsCreating] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    if (!token) return undefined;

    let isCancelled = false;

    async function loadInitialTasks() {
      try {
        const data = await fetchTasks(token);
        if (!isCancelled) {
          setTasks(data.tasks || []);
          setErrorMessage('');
        }
      } catch (error) {
        if (!isCancelled) {
          setErrorMessage(error.message || 'Failed to load your tasks.');
        }
      } finally {
        if (!isCancelled) {
          setIsLoadingTasks(false);
        }
      }
    }

    loadInitialTasks();

    return () => {
      isCancelled = true;
    };
  }, [token]);

  function showSuccess(message) {
    setErrorMessage('');
    setSuccessMessage(message);
  }

  async function handleCreateTask(taskData) {
    setIsCreating(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const data = await createTask(token, taskData);
      setTasks((prev) => [data.task, ...prev]);
      showSuccess(data.message || 'Task created successfully.');
      return true;
    } catch (error) {
      setErrorMessage(error.message || 'Could not create task.');
      return false;
    } finally {
      setIsCreating(false);
    }
  }

  async function handleUpdateTask(taskId, taskData) {
    setBusyTaskId(taskId);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const data = await updateTask(token, taskId, taskData);
      setTasks((prev) =>
        prev.map((item) => (item.id === taskId ? data.task : item))
      );
      showSuccess(data.message || 'Task updated successfully.');
      return true;
    } catch (error) {
      setErrorMessage(error.message || 'Could not update task.');
      return false;
    } finally {
      setBusyTaskId(null);
    }
  }

  async function handleDeleteTask(taskId) {
    setBusyTaskId(taskId);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const data = await deleteTask(token, taskId);
      setTasks((prev) => prev.filter((item) => item.id !== taskId));
      showSuccess(data.message || 'Task deleted successfully.');
      return true;
    } catch (error) {
      setErrorMessage(error.message || 'Could not delete task.');
      return false;
    } finally {
      setBusyTaskId(null);
    }
  }

  async function handleStatusChange(taskId, actionFn) {
    setBusyTaskId(taskId);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const data = await actionFn(token, taskId);
      setTasks((prev) =>
        prev.map((item) => (item.id === taskId ? data.task : item))
      );
      showSuccess(data.message || 'Task status updated.');
    } catch (error) {
      setErrorMessage(error.message || 'Could not update task status.');
    } finally {
      setBusyTaskId(null);
    }
  }

  const stats = useMemo(() => computeDashboardStats(tasks), [tasks]);
  const upcomingTasks = useMemo(() => getUpcomingTasks(tasks), [tasks]);
  const visibleTasks = useMemo(
    () => getVisibleTasks(tasks, { filter, searchQuery, sortBy }),
    [tasks, filter, searchQuery, sortBy]
  );

  const filterCountMap = {
    All: stats.total,
    Pending: stats.pending,
    Completed: stats.completed,
    Overdue: stats.overdue,
    Upcoming: stats.upcoming,
  };

  return (
    <div className="dashboard-shell">
      <AppHeader />

      <main className="dashboard-main">
        <section className="dashboard-intro">
          <div>
            <h1>My Task Dashboard</h1>
            <p className="dashboard-lead">
              Stay organized and track deadlines privately, {user?.name}.
            </p>
          </div>
        </section>

        <section className="stats-grid" aria-label="Dashboard statistics">
          <div className="stat-box">
            <span className="stat-label">Total Tasks</span>
            <strong className="stat-value">{stats.total}</strong>
          </div>
          <div className="stat-box stat-pending">
            <span className="stat-label">Pending Tasks</span>
            <strong className="stat-value">{stats.pending}</strong>
          </div>
          <div className="stat-box stat-completed">
            <span className="stat-label">Completed Tasks</span>
            <strong className="stat-value">{stats.completed}</strong>
          </div>
          <div className="stat-box stat-overdue">
            <span className="stat-label">Overdue Tasks</span>
            <strong className="stat-value">{stats.overdue}</strong>
          </div>
          <div className="stat-box stat-upcoming">
            <span className="stat-label">Upcoming Tasks</span>
            <strong className="stat-value">{stats.upcoming}</strong>
          </div>
        </section>

        {errorMessage && (
          <div className="alert-error alert-dismissible" role="alert">
            <span>{errorMessage}</span>
            <button
              type="button"
              className="alert-close"
              onClick={() => setErrorMessage('')}
              aria-label="Dismiss error message"
            >
              ×
            </button>
          </div>
        )}

        {successMessage && (
          <div className="alert-success alert-dismissible" role="status">
            <span>{successMessage}</span>
            <button
              type="button"
              className="alert-close"
              onClick={() => setSuccessMessage('')}
              aria-label="Dismiss success message"
            >
              ×
            </button>
          </div>
        )}

        <div className="dashboard-top-panels">
          <section className="dashboard-card">
            <h2 className="section-heading">Create New Task</h2>
            <TaskForm onSubmit={handleCreateTask} isSubmitting={isCreating} />
          </section>

          <aside className="dashboard-card upcoming-panel">
            <div className="upcoming-header">
              <h2 className="section-heading">Upcoming Tasks</h2>
              {upcomingTasks.length > 0 && (
                <button
                  type="button"
                  className="upcoming-view-all"
                  onClick={() => setFilter('Upcoming')}
                >
                  Filter list
                </button>
              )}
            </div>

            {isLoadingTasks ? (
              <p className="upcoming-muted">Loading upcoming deadlines...</p>
            ) : upcomingTasks.length === 0 ? (
              <div className="upcoming-empty">
                <p>No upcoming tasks with future due dates.</p>
              </div>
            ) : (
              <ul className="upcoming-list">
                {upcomingTasks.slice(0, 5).map((task) => (
                  <li key={task.id} className="upcoming-item">
                    <div className="upcoming-item-main">
                      <span className="upcoming-item-title">{task.title}</span>
                      <span className="upcoming-item-date">
                        Due {formatDueDate(task.dueDate)}
                      </span>
                    </div>
                    <span
                      className={`priority-badge priority-${task.priority.toLowerCase()}`}
                    >
                      {task.priority}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>

        <section className="tasks-section">
          <div className="tasks-controls-card">
            <div className="tasks-toolbar">
              <div className="search-input-wrap">
                <label htmlFor="task-search" className="sr-only">
                  Search tasks
                </label>
                <input
                  id="task-search"
                  type="search"
                  placeholder="Search tasks by title or description..."
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="btn-clear-search"
                    onClick={() => setSearchQuery('')}
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="sort-control">
                <label htmlFor="task-sort">Sort by</label>
                <select
                  id="task-sort"
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value)}
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="filter-tabs" role="tablist" aria-label="Filter tasks">
              {FILTER_OPTIONS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={filter === item.key}
                  className={`filter-tab ${filter === item.key ? 'active' : ''}`}
                  onClick={() => setFilter(item.key)}
                >
                  <span>{item.label}</span>
                  <span className="filter-count">{filterCountMap[item.key]}</span>
                </button>
              ))}
            </div>
          </div>

          {isLoadingTasks ? (
            <div className="tasks-loading" role="status" aria-live="polite">
              <div className="spinner" aria-hidden="true" />
              <p>Loading your tasks...</p>
            </div>
          ) : visibleTasks.length === 0 ? (
            <div className="empty-state">
              <h3>
                {tasks.length === 0
                  ? 'No tasks yet'
                  : 'No matching tasks found'}
              </h3>
              <p>
                {tasks.length === 0
                  ? 'Create your first task using the form above.'
                  : searchQuery.trim()
                    ? 'Try adjusting your search keywords or switching filters.'
                    : `You have no ${filter.toLowerCase()} tasks right now.`}
              </p>
              {(filter !== 'All' || searchQuery) && tasks.length > 0 && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setFilter('All');
                    setSearchQuery('');
                  }}
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className="tasks-grid">
              {visibleTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  isBusy={busyTaskId === task.id}
                  onUpdate={handleUpdateTask}
                  onDelete={handleDeleteTask}
                  onComplete={(id) => handleStatusChange(id, completeTask)}
                  onReopen={(id) => handleStatusChange(id, reopenTask)}
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
