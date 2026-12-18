import { useState } from 'react';
import { formatDueDate, isTaskOverdue } from '../utils/taskUtils';
import TaskForm from './TaskForm';

export default function TaskCard({
  task,
  isBusy,
  onUpdate,
  onDelete,
  onComplete,
  onReopen,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  const isCompleted = task.status === 'Completed';
  const isOverdue = isTaskOverdue(task);
  const priorityClass = `priority-${task.priority.toLowerCase()}`;

  async function handleSaveEdit(updatedFields) {
    const didSucceed = await onUpdate(task.id, updatedFields);
    if (didSucceed) {
      setIsEditing(false);
    }
    return didSucceed;
  }

  async function handleConfirmDelete() {
    const didSucceed = await onDelete(task.id);
    if (didSucceed) {
      setIsConfirmingDelete(false);
    }
  }

  if (isEditing) {
    return (
      <article className="task-card task-card-editing">
        <div className="task-edit-header">
          <h3>Edit Task</h3>
        </div>
        <TaskForm
          initialTask={task}
          onSubmit={handleSaveEdit}
          onCancel={() => setIsEditing(false)}
          isSubmitting={isBusy}
          submitLabel="Save Changes"
        />
      </article>
    );
  }

  return (
    <article
      className={`task-card ${isCompleted ? 'task-card-completed' : ''} ${
        isOverdue ? 'task-card-overdue' : ''
      }`}
    >
      <div className="task-card-top">
        <div className="task-badges">
          <span className={`priority-badge ${priorityClass}`}>
            {task.priority} Priority
          </span>
          <span
            className={`task-status-badge ${
              isCompleted
                ? 'status-completed'
                : isOverdue
                  ? 'status-overdue'
                  : 'status-pending'
            }`}
          >
            {isOverdue ? 'Overdue' : task.status}
          </span>
        </div>
        <span className={`task-due-date ${isOverdue ? 'due-overdue' : ''}`}>
          Due: {formatDueDate(task.dueDate)}
        </span>
      </div>

      <h3 className="task-title">{task.title}</h3>
      <p className="task-description">
        {task.description ? task.description : 'No description provided.'}
      </p>

      {isConfirmingDelete ? (
        <div className="delete-confirm-bar" role="alert">
          <span>Delete this task permanently?</span>
          <div className="delete-confirm-actions">
            <button
              type="button"
              className="btn-danger"
              onClick={handleConfirmDelete}
              disabled={isBusy}
            >
              {isBusy ? 'Deleting...' : 'Confirm Delete'}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setIsConfirmingDelete(false)}
              disabled={isBusy}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="task-actions">
          {isCompleted ? (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => onReopen(task.id)}
              disabled={isBusy}
            >
              {isBusy ? 'Updating...' : 'Reopen'}
            </button>
          ) : (
            <button
              type="button"
              className="btn-success"
              onClick={() => onComplete(task.id)}
              disabled={isBusy}
            >
              {isBusy ? 'Updating...' : 'Complete'}
            </button>
          )}

          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setIsConfirmingDelete(false);
              setIsEditing(true);
            }}
            disabled={isBusy}
          >
            Edit
          </button>

          <button
            type="button"
            className="btn-danger-outline"
            onClick={() => setIsConfirmingDelete(true)}
            disabled={isBusy}
          >
            Delete
          </button>
        </div>
      )}
    </article>
  );
}
