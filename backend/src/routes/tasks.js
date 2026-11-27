const express = require('express');
const { Task, TaskEvent, User, Department, AuditLog } = require('../models');
const { authenticate, authorize } = require('../middleware/auth');
const { workflowEngine, TASK_WORKFLOW } = require('../services/workflowEngine');
const { recordAudit } = require('../services/auditService');

const router = express.Router();

// GET /api/tasks — List tasks with server-side role isolation
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { role, departmentId, id: userId } = req.user;
    const { status, priority, assigneeId } = req.query;

    let whereClause = {};

    // 4-Layer Authorization Scope
    if (role === 'Staff') {
      whereClause.assigneeId = userId;
    } else if (role === 'Manager' || role === 'Viewer') {
      if (departmentId) whereClause.departmentId = departmentId;
    }
    // Admin sees all

    if (status) whereClause.status = status;
    if (priority) whereClause.priority = priority;
    if (assigneeId && role === 'Admin') whereClause.assigneeId = assigneeId;

    const tasks = await Task.findAll({
      where: whereClause,
      include: [
        { model: User, as: 'assignee', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'creator', attributes: ['id', 'name', 'email'] },
        { model: Department, as: 'department', attributes: ['id', 'name'] },
      ],
      order: [['createdAt', 'DESC']],
    });

    // Compute overdue status on-the-fly (clean architecture: computed, not stored)
    const now = new Date();
    const formatted = tasks.map((t) => {
      const isOverdue = t.dueDate && new Date(t.dueDate) < now && !['COMPLETED', 'CANCELLED'].includes(t.status);
      return {
        ...t.toJSON(),
        isOverdue,
      };
    });

    return res.json({
      role,
      count: formatted.length,
      data: formatted,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/tasks/:id — Fetch task details with dynamic availableTransitions
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;
    const task = await Task.findByPk(id, {
      include: [
        { model: User, as: 'assignee', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'creator', attributes: ['id', 'name', 'email'] },
        { model: Department, as: 'department', attributes: ['id', 'name'] },
        {
          model: TaskEvent,
          as: 'events',
          include: [{ model: User, as: 'actor', attributes: ['id', 'name'] }],
        },
      ],
    });

    if (!task) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Task not found' } });
    }

    // Object-level policy check
    const { role, departmentId, id: userId } = req.user;
    if (role === 'Staff' && task.assigneeId !== userId) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Access denied to task.' } });
    }
    if ((role === 'Manager' || role === 'Viewer') && task.departmentId !== departmentId) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Task is outside your department.' } });
    }

    const entityScope = {
      ownerId: task.creatorId,
      assigneeId: task.assigneeId,
      departmentId: task.departmentId,
    };

    const availableTransitions = workflowEngine.getAvailableTransitions(
      TASK_WORKFLOW,
      task,
      entityScope,
      req.user
    );

    return res.json({
      data: {
        ...task.toJSON(),
        availableTransitions,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/tasks — Create task (Admin & Manager)
router.post('/', authenticate, authorize(['Admin', 'Manager']), async (req, res, next) => {
  try {
    const { title, description, priority, assigneeId, departmentId, dueDate } = req.body;

    if (!title) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Title is required' } });
    }

    const assignedDept = req.user.role === 'Admin' ? (departmentId || 1) : (req.user.departmentId || 1);

    const task = await Task.create({
      title,
      description: description || '',
      priority: priority || 'MED',
      status: 'DRAFT',
      departmentId: assignedDept,
      assigneeId: assigneeId || null,
      creatorId: req.user.id,
      dueDate: dueDate || null,
    });

    await TaskEvent.create({
      taskId: task.id,
      actorId: req.user.id,
      type: 'CREATED',
      fromValue: null,
      toValue: 'DRAFT',
      note: 'Task initialized',
    });

    await recordAudit({
      action: 'TASK_CREATED',
      resource: 'Task',
      resourceId: task.id,
      req,
      details: { title: task.title, departmentId: task.departmentId }
    });

    return res.status(201).json({ data: task });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/tasks/:id — Edit task details & save work
router.patch('/:id', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { title, description, priority, dueDate, assigneeId } = req.body;

    const task = await Task.findByPk(id);
    if (!task) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Task not found' } });
    }

    const { role, departmentId, id: userId } = req.user;
    const isManagerOrAdmin = role === 'Admin' || role === 'Manager';

    if (role === 'Staff' && task.assigneeId !== userId) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'You can only edit tasks assigned to you.' } });
    }
    if (role === 'Manager' && task.departmentId !== departmentId) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Task is outside your department.' } });
    }
    if (role === 'Viewer') {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Viewers cannot edit tasks.' } });
    }

    const changes = [];
    if (isManagerOrAdmin && title !== undefined && String(title).trim() !== '' && title !== task.title) {
      task.title = String(title).trim();
      changes.push('title');
    }
    if (description !== undefined && description !== task.description) {
      task.description = description;
      changes.push('description');
    }
    if (isManagerOrAdmin && priority !== undefined && ['LOW', 'MED', 'HIGH', 'URGENT'].includes(priority) && priority !== task.priority) {
      task.priority = priority;
      changes.push('priority');
    }
    if (isManagerOrAdmin && dueDate !== undefined) {
      const normalizedDue = dueDate || null;
      if (normalizedDue !== task.dueDate) {
        task.dueDate = normalizedDue;
        changes.push('dueDate');
      }
    }
    if (isManagerOrAdmin && assigneeId !== undefined) {
      const normalizedAssignee = assigneeId ? String(assigneeId).trim() : null;
      if (normalizedAssignee !== task.assigneeId) {
        task.assigneeId = normalizedAssignee;
        changes.push('assignee');
      }
    }

    task.version += 1;
    await task.save();

    await TaskEvent.create({
      taskId: task.id,
      actorId: req.user.id,
      type: 'EDITED',
      fromValue: null,
      toValue: null,
      note: changes.length > 0 ? `Updated ${changes.join(', ')}` : 'Saved task details',
    });

    await recordAudit({
      action: 'TASK_UPDATED',
      resource: 'Task',
      resourceId: task.id,
      req,
      details: { changes, version: task.version },
    });

    const updated = await Task.findByPk(task.id, {
      include: [
        { model: User, as: 'assignee', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'creator', attributes: ['id', 'name', 'email'] },
        { model: Department, as: 'department', attributes: ['id', 'name'] },
        {
          model: TaskEvent,
          as: 'events',
          include: [{ model: User, as: 'actor', attributes: ['id', 'name'] }],
        },
      ],
    });

    return res.json({
      message: 'Task updated successfully',
      data: updated,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/tasks/:id/transition — Execute validated workflow transition
router.post('/:id/transition', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { to, workNote, rejectionReason, assigneeId, note } = req.body;

    const task = await Task.findByPk(id);
    if (!task) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Task not found' } });
    }

    const entityScope = {
      ownerId: task.creatorId,
      assigneeId: task.assigneeId,
      departmentId: task.departmentId,
    };

    // Evaluate transition using Workflow Engine
    const transition = workflowEngine.canTransition(
      TASK_WORKFLOW,
      task,
      entityScope,
      req.user,
      to,
      req.body
    );

    const oldStatus = task.status;
    task.status = to;
    task.version += 1;

    if (to === 'ASSIGNED' && assigneeId) {
      task.assigneeId = assigneeId;
    }

    await task.save();

    await TaskEvent.create({
      taskId: task.id,
      actorId: req.user.id,
      type: to === oldStatus ? 'REASSIGNED' : 'STATUS_CHANGED',
      fromValue: oldStatus,
      toValue: to,
      note: note || workNote || rejectionReason || null,
    });

    await recordAudit({
      action: `TASK_${transition.auditLabel}`,
      resource: 'Task',
      resourceId: task.id,
      req,
      details: { from: oldStatus, to, version: task.version }
    });

    return res.json({
      message: `Task transitioned to ${to}`,
      data: task,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/tasks/export/csv — Enhanced Team Operations CSV Export
router.get('/export/csv', authenticate, async (req, res, next) => {
  try {
    const { role, departmentId, id: userId } = req.user;
    const { status, type } = req.query;

    let whereClause = {};
    if (role === 'Staff') {
      whereClause.assigneeId = userId;
    } else if (role === 'Manager' || role === 'Viewer') {
      if (departmentId) whereClause.departmentId = departmentId;
    }
    if (status) whereClause.status = status;

    const tasks = await Task.findAll({
      where: whereClause,
      include: [
        { model: User, as: 'assignee', attributes: ['name', 'email'] },
        { model: User, as: 'creator', attributes: ['name', 'email'] },
        { model: Department, as: 'department', attributes: ['name'] },
      ],
      order: [['createdAt', 'DESC']],
    });

    const now = new Date();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="pravaha-operational-report-${now.toISOString().slice(0, 10)}.csv"`);

    res.write('Task ID,Title,Status,Priority,Assigned By,Assigned To,Department,Due Date,Is Overdue,Created At,Last Updated\n');

    for (const t of tasks) {
      const isOverdue = t.dueDate && new Date(t.dueDate) < now && !['COMPLETED', 'CANCELLED'].includes(t.status) ? 'YES' : 'NO';
      const line = [
        t.id,
        `"${(t.title || '').replace(/"/g, '""')}"`,
        t.status,
        t.priority,
        `"${(t.creator?.name || 'System').replace(/"/g, '""')}"`,
        `"${(t.assignee?.name || 'Unassigned').replace(/"/g, '""')}"`,
        `"${(t.department?.name || 'General').replace(/"/g, '""')}"`,
        t.dueDate ? new Date(t.dueDate).toLocaleDateString() : 'None',
        isOverdue,
        t.createdAt.toISOString().slice(0, 19).replace('T', ' '),
        t.updatedAt.toISOString().slice(0, 19).replace('T', ' '),
      ].join(',');
      res.write(line + '\n');
    }
    return res.end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
