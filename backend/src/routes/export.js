const express = require('express');
const { Task, LeaveRequest, Issue, User, Department, LeaveType } = require('../models');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// GET /api/export/:domain — Team operational CSV export for any domain
router.get('/:domain', authenticate, async (req, res, next) => {
  try {
    const { domain } = req.params;
    const { role, departmentId, id: userId } = req.user;
    const now = new Date();

    if (domain === 'tasks') {
      let whereClause = {};
      if (role === 'Staff') whereClause.assigneeId = userId;
      else if (role === 'Manager' || role === 'Viewer') {
        if (departmentId) whereClause.departmentId = departmentId;
      }

      const tasks = await Task.findAll({
        where: whereClause,
        include: [
          { model: User, as: 'assignee', attributes: ['name', 'email'] },
          { model: User, as: 'creator', attributes: ['name', 'email'] },
          { model: Department, as: 'department', attributes: ['name'] },
        ],
        order: [['createdAt', 'DESC']],
      });

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="pravaha-tasks-${now.toISOString().slice(0, 10)}.csv"`);
      res.write('Task ID,Title,Status,Priority,Assigned By,Assigned To,Department,Due Date,Is Overdue,Created At\n');

      for (const t of tasks) {
        const isOverdue = t.dueDate && new Date(t.dueDate) < now && !['COMPLETED', 'CANCELLED'].includes(t.status) ? 'YES' : 'NO';
        res.write([
          t.id,
          `"${(t.title || '').replace(/"/g, '""')}"`,
          t.status,
          t.priority,
          `"${(t.creator?.name || 'Admin').replace(/"/g, '""')}"`,
          `"${(t.assignee?.name || 'Unassigned').replace(/"/g, '""')}"`,
          `"${(t.department?.name || 'General').replace(/"/g, '""')}"`,
          t.dueDate ? new Date(t.dueDate).toLocaleDateString() : 'None',
          isOverdue,
          t.createdAt.toISOString().slice(0, 19).replace('T', ' '),
        ].join(',') + '\n');
      }
      return res.end();
    }

    if (domain === 'leaves') {
      let whereClause = {};
      if (role === 'Staff') whereClause.requesterId = userId;

      const leaves = await LeaveRequest.findAll({
        where: whereClause,
        include: [
          { model: User, as: 'requester', attributes: ['name', 'email', 'departmentId'] },
          { model: User, as: 'approver', attributes: ['name', 'email'] },
          { model: LeaveType, as: 'leaveType', attributes: ['code', 'name'] },
        ],
        order: [['createdAt', 'DESC']],
      });

      const filtered = role === 'Manager'
        ? leaves.filter((l) => l.requester?.departmentId === departmentId)
        : leaves;

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="pravaha-leaves-${now.toISOString().slice(0, 10)}.csv"`);
      res.write('Leave ID,Requester,Leave Type,Start Date,End Date,Status,Decided By,Reason,Submitted At\n');

      for (const l of filtered) {
        res.write([
          l.id,
          `"${(l.requester?.name || 'Employee').replace(/"/g, '""')}"`,
          `"${(l.leaveType?.name || 'Leave').replace(/"/g, '""')}"`,
          l.startDate,
          l.endDate,
          l.status,
          `"${(l.approver?.name || (l.status === 'PENDING' ? 'Pending Review' : 'Manager')).replace(/"/g, '""')}"`,
          `"${(l.reason || '').replace(/"/g, '""')}"`,
          l.createdAt.toISOString().slice(0, 19).replace('T', ' '),
        ].join(',') + '\n');
      }
      return res.end();
    }

    if (domain === 'issues') {
      let whereClause = {};
      if (role === 'Staff') whereClause.reporterId = userId;
      else if (role === 'Manager' || role === 'Viewer') {
        if (departmentId) whereClause.departmentId = departmentId;
      }

      const issues = await Issue.findAll({
        where: whereClause,
        include: [
          { model: User, as: 'reporter', attributes: ['name', 'email'] },
          { model: User, as: 'assignee', attributes: ['name', 'email'] },
          { model: Department, as: 'department', attributes: ['name'] },
          { model: Task, as: 'linkedTask', attributes: ['id', 'title'] },
        ],
        order: [['createdAt', 'DESC']],
      });

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="pravaha-issues-${now.toISOString().slice(0, 10)}.csv"`);
      res.write('Issue ID,Title,Type,Severity,Status,Reported By,Assigned To,Department,Linked Task,Reported At\n');

      for (const i of issues) {
        res.write([
          i.id,
          `"${(i.title || '').replace(/"/g, '""')}"`,
          i.type,
          i.severity,
          i.status,
          `"${(i.reporter?.name || 'Reporter').replace(/"/g, '""')}"`,
          `"${(i.assignee?.name || 'Unassigned').replace(/"/g, '""')}"`,
          `"${(i.department?.name || 'General').replace(/"/g, '""')}"`,
          `"${(i.linkedTask?.title ? '#' + i.linkedTask.id + ' ' + i.linkedTask.title : 'None').replace(/"/g, '""')}"`,
          i.createdAt.toISOString().slice(0, 19).replace('T', ' '),
        ].join(',') + '\n');
      }
      return res.end();
    }

    return res.status(400).json({ error: { message: 'Unknown export domain' } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
