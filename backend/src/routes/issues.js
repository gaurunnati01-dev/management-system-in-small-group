const express = require('express');
const { Issue, User, Department, Task } = require('../models');
const { authenticate, authorize } = require('../middleware/auth');
const { workflowEngine, ISSUE_WORKFLOW } = require('../services/workflowEngine');
const { recordAudit } = require('../services/auditService');

const router = express.Router();

// GET /api/issues — List issues
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { role, departmentId, id: userId } = req.user;
    let whereClause = {};

    if (role === 'Staff') {
      whereClause.reporterId = userId;
    } else if (role === 'Manager' || role === 'Viewer') {
      if (departmentId) whereClause.departmentId = departmentId;
    }

    const issues = await Issue.findAll({
      where: whereClause,
      include: [
        { model: User, as: 'reporter', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'assignee', attributes: ['id', 'name', 'email'] },
        { model: Department, as: 'department', attributes: ['id', 'name'] },
        { model: Task, as: 'linkedTask', attributes: ['id', 'title'] },
      ],
      order: [['createdAt', 'DESC']],
    });

    return res.json({ data: issues });
  } catch (err) {
    next(err);
  }
});

// POST /api/issues — Report an issue / blocker
router.post('/', authenticate, async (req, res, next) => {
  try {
    const { title, description, type, severity, linkedTaskId } = req.body;

    if (!title) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Title is required' } });
    }

    const issue = await Issue.create({
      title,
      description: description || '',
      type: type || 'OPERATIONAL',
      severity: severity || 'MED',
      status: 'OPEN',
      reporterId: req.user.id,
      departmentId: req.user.departmentId || 1,
      linkedTaskId: linkedTaskId || null,
    });

    await recordAudit({
      action: 'ISSUE_REPORTED',
      resource: 'Issue',
      resourceId: issue.id,
      req,
      details: { title: issue.title, type: issue.type, severity: issue.severity }
    });

    return res.status(201).json({ data: issue });
  } catch (err) {
    next(err);
  }
});

// POST /api/issues/:id/transition — Workflow Transition
router.post('/:id/transition', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { to, assigneeId } = req.body;

    const issue = await Issue.findByPk(id);
    if (!issue) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Issue not found' } });
    }

    const entityScope = {
      ownerId: issue.reporterId,
      assigneeId: issue.assigneeId,
      departmentId: issue.departmentId,
    };

    const transition = workflowEngine.canTransition(
      ISSUE_WORKFLOW,
      issue,
      entityScope,
      req.user,
      to,
      req.body
    );

    const oldStatus = issue.status;
    issue.status = to;
    if (to === 'ASSIGNED' && assigneeId) {
      issue.assigneeId = assigneeId;
    }
    issue.version += 1;
    await issue.save();

    await recordAudit({
      action: `ISSUE_${transition.auditLabel}`,
      resource: 'Issue',
      resourceId: issue.id,
      req,
      details: { from: oldStatus, to, version: issue.version }
    });

    return res.json({
      message: `Issue transitioned to ${to}`,
      data: issue,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
