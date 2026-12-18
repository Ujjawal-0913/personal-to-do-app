import mongoose from 'mongoose';
import Task from '../models/Task.js';
import {
  computeTaskStats,
  formatTaskResponse,
  validateAndNormalizeTaskPayload,
} from '../utils/taskHelpers.js';

/**
 * Creates task route handlers scoped strictly to the authenticated user (req.user.id).
 */
export function createTaskController({
  TaskModel = Task,
  isValidObjectId = mongoose.isValidObjectId,
} = {}) {
  function validateTaskId(id, res) {
    if (!isValidObjectId(id)) {
      res.status(400).json({
        status: 'error',
        message: 'Invalid task ID format.',
      });
      return false;
    }
    return true;
  }

  async function updateTaskStatus(req, res, next, status, successMessage) {
    try {
      const { id } = req.params;
      if (!validateTaskId(id, res)) return;

      const task = await TaskModel.findOneAndUpdate(
        { _id: id, user: req.user.id },
        { $set: { status } },
        { new: true, runValidators: true }
      );

      if (!task) {
        return res.status(404).json({
          status: 'error',
          message: 'Task not found.',
        });
      }

      return res.status(200).json({
        status: 'ok',
        message: successMessage,
        task: formatTaskResponse(task),
      });
    } catch (error) {
      return next(error);
    }
  }

  async function createTask(req, res, next) {
    try {
      const { data, error } = validateAndNormalizeTaskPayload(req.body, {
        isUpdate: false,
      });
      if (error) {
        return res.status(400).json({
          status: 'error',
          message: error,
        });
      }

      const task = await TaskModel.create({
        ...data,
        user: req.user.id,
      });

      return res.status(201).json({
        status: 'ok',
        message: 'Task created successfully.',
        task: formatTaskResponse(task),
      });
    } catch (err) {
      if (err?.name === 'ValidationError') {
        const firstMessage =
          Object.values(err.errors || {})[0]?.message || 'Invalid task data.';
        return res.status(400).json({
          status: 'error',
          message: firstMessage,
        });
      }
      return next(err);
    }
  }

  async function getTasks(req, res, next) {
    try {
      const tasks = await TaskModel.find({ user: req.user.id }).sort({
        createdAt: -1,
      });

      return res.status(200).json({
        status: 'ok',
        count: tasks.length,
        tasks: tasks.map(formatTaskResponse),
      });
    } catch (error) {
      return next(error);
    }
  }

  async function getTaskById(req, res, next) {
    try {
      const { id } = req.params;
      if (!validateTaskId(id, res)) return;

      const task = await TaskModel.findOne({ _id: id, user: req.user.id });
      if (!task) {
        return res.status(404).json({
          status: 'error',
          message: 'Task not found.',
        });
      }

      return res.status(200).json({
        status: 'ok',
        task: formatTaskResponse(task),
      });
    } catch (error) {
      return next(error);
    }
  }

  async function updateTask(req, res, next) {
    try {
      const { id } = req.params;
      if (!validateTaskId(id, res)) return;

      const { data, error } = validateAndNormalizeTaskPayload(req.body, {
        isUpdate: true,
      });
      if (error) {
        return res.status(400).json({
          status: 'error',
          message: error,
        });
      }

      const task = await TaskModel.findOneAndUpdate(
        { _id: id, user: req.user.id },
        { $set: data },
        { new: true, runValidators: true }
      );

      if (!task) {
        return res.status(404).json({
          status: 'error',
          message: 'Task not found.',
        });
      }

      return res.status(200).json({
        status: 'ok',
        message: 'Task updated successfully.',
        task: formatTaskResponse(task),
      });
    } catch (err) {
      if (err?.name === 'ValidationError') {
        const firstMessage =
          Object.values(err.errors || {})[0]?.message || 'Invalid task data.';
        return res.status(400).json({
          status: 'error',
          message: firstMessage,
        });
      }
      return next(err);
    }
  }

  async function deleteTask(req, res, next) {
    try {
      const { id } = req.params;
      if (!validateTaskId(id, res)) return;

      const task = await TaskModel.findOneAndDelete({
        _id: id,
        user: req.user.id,
      });

      if (!task) {
        return res.status(404).json({
          status: 'error',
          message: 'Task not found.',
        });
      }

      return res.status(200).json({
        status: 'ok',
        message: 'Task deleted successfully.',
      });
    } catch (error) {
      return next(error);
    }
  }

  function completeTask(req, res, next) {
    return updateTaskStatus(
      req,
      res,
      next,
      'Completed',
      'Task marked as completed.'
    );
  }

  function reopenTask(req, res, next) {
    return updateTaskStatus(req, res, next, 'Pending', 'Task reopened.');
  }

  async function getTaskStats(req, res, next) {
    try {
      const tasks = await TaskModel.find({ user: req.user.id }).sort({
        createdAt: -1,
      });

      return res.status(200).json({
        status: 'ok',
        stats: computeTaskStats(tasks),
      });
    } catch (error) {
      return next(error);
    }
  }

  return {
    createTask,
    getTasks,
    getTaskStats,
    getTaskById,
    updateTask,
    deleteTask,
    completeTask,
    reopenTask,
  };
}

const defaultController = createTaskController();

export const {
  createTask,
  getTasks,
  getTaskStats,
  getTaskById,
  updateTask,
  deleteTask,
  completeTask,
  reopenTask,
} = defaultController;
