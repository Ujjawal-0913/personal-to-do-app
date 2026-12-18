import { useState } from 'react';
import { validateTaskForm } from '../utils/validation';

function formatDateInputValue(dueDate) {
  if (!dueDate) return '';
  const date = new Date(dueDate);
  if (Number.isNaN(date.getTime())) return '';

  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function TaskForm({
  initialTask = null,
  onSubmit,
  onCancel = null,
  isSubmitting = false,
  submitLabel = 'Create Task',
}) {
  const [formData, setFormData] = useState({
    title: initialTask?.title || '',
    description: initialTask?.description || '',
    priority: initialTask?.priority || 'Medium',
    dueDate: formatDateInputValue(initialTask?.dueDate),
  });
  const [fieldErrors, setFieldErrors] = useState({});

  function handleChange(event) {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const errors = validateTaskForm(formData);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    const didSucceed = await onSubmit({
      title: formData.title.trim(),
      description: formData.description.trim(),
      priority: formData.priority,
      dueDate: formData.dueDate ? new Date(formData.dueDate).toISOString() : null,
    });

    if (didSucceed && !initialTask) {
      setFormData({
        title: '',
        description: '',
        priority: 'Medium',
        dueDate: '',
      });
      setFieldErrors({});
    }
  }

  const idPrefix = initialTask ? `edit-${initialTask.id}` : 'create';

  return (
    <form className="task-form" onSubmit={handleSubmit} noValidate>
      <div className="task-form-grid">
        <div className="form-group task-title-field">
          <label htmlFor={`${idPrefix}-title`}>Title</label>
          <input
            id={`${idPrefix}-title`}
            name="title"
            type="text"
            placeholder="e.g., Prepare sprint review notes"
            value={formData.title}
            onChange={handleChange}
            aria-invalid={Boolean(fieldErrors.title)}
            aria-describedby={fieldErrors.title ? `${idPrefix}-title-error` : undefined}
            disabled={isSubmitting}
          />
          {fieldErrors.title && (
            <span id={`${idPrefix}-title-error`} className="field-error">
              {fieldErrors.title}
            </span>
          )}
        </div>

        <div className="form-group">
          <label htmlFor={`${idPrefix}-priority`}>Priority</label>
          <select
            id={`${idPrefix}-priority`}
            name="priority"
            value={formData.priority}
            onChange={handleChange}
            disabled={isSubmitting}
          >
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
          </select>
          {fieldErrors.priority && (
            <span className="field-error">{fieldErrors.priority}</span>
          )}
        </div>

        <div className="form-group">
          <label htmlFor={`${idPrefix}-due-date`}>Due date &amp; time</label>
          <input
            id={`${idPrefix}-due-date`}
            name="dueDate"
            type="datetime-local"
            value={formData.dueDate}
            onChange={handleChange}
            aria-invalid={Boolean(fieldErrors.dueDate)}
            disabled={isSubmitting}
          />
          {fieldErrors.dueDate && (
            <span className="field-error">{fieldErrors.dueDate}</span>
          )}
        </div>
      </div>

      <div className="form-group">
        <label htmlFor={`${idPrefix}-description`}>Description (optional)</label>
        <textarea
          id={`${idPrefix}-description`}
          name="description"
          rows={3}
          placeholder="Add context, links, or next steps..."
          value={formData.description}
          onChange={handleChange}
          aria-invalid={Boolean(fieldErrors.description)}
          disabled={isSubmitting}
        />
        {fieldErrors.description && (
          <span className="field-error">{fieldErrors.description}</span>
        )}
      </div>

      <div className="task-form-actions">
        <button type="submit" className="btn-primary" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            className="btn-secondary"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
