const express = require('express');
const { Task, LeaveRequest, Issue, User, Department } = require('../models');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// GET /api/dashboard/summary — Metrics & counters according to user role
router.get('/summary', authenticate, async (req, res, next) => {
  try {
    const { role, departmentId, id: userId } = req.user;
    const now = new Date();

    let taskScope = {};
    if (role === 'Staff') taskScope.assigneeId = userId;
    else if (role === 'Manager' || role === 'Viewer') taskScope.departmentId = departmentId;

    const [tasks, leaves, issues, usersCount] = await Promise.all([
      Task.findAll({ where: taskScope }),
      LeaveRequest.findAll({
        where: role === 'Staff' ? { requesterId: userId } : {},
      }),
      Issue.findAll({
        where: role === 'Staff' ? { reporterId: userId } : (role === 'Manager' ? { departmentId } : {}),
      }),
      role === 'Admin' ? User.count() : null,
    ]);

    const activeTasks = tasks.filter((t) => !['COMPLETED', 'CANCELLED'].includes(t.status));
    const overdueTasks = tasks.filter((t) => t.dueDate && new Date(t.dueDate) < now && !['COMPLETED', 'CANCELLED'].includes(t.status));
    const completedTasks = tasks.filter((t) => t.status === 'COMPLETED');

    const pendingLeaves = leaves.filter((l) => l.status === 'PENDING');
    const openIssues = issues.filter((i) => !['CLOSED', 'RESOLVED'].includes(i.status));

    return res.json({
      role,
      metrics: {
        activeTasks: activeTasks.length,
        overdueTasks: overdueTasks.length,
        completedTasks: completedTasks.length,
        pendingLeaves: pendingLeaves.length,
        openIssues: openIssues.length,
        totalUsers: usersCount,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
