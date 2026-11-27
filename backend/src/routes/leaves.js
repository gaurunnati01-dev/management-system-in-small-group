const express = require('express');
const { Op } = require('sequelize');
const { LeaveRequest, LeaveBalance, LeaveType, User, AuditLog } = require('../models');
const { authenticate, authorize } = require('../middleware/auth');
const { workflowEngine, LEAVE_WORKFLOW } = require('../services/workflowEngine');
const { recordAudit } = require('../services/auditService');

const router = express.Router();

// GET /api/leaves/balances — Get leave balances for authenticated user
router.get('/balances', authenticate, async (req, res, next) => {
  try {
    const balances = await LeaveBalance.findAll({
      where: { userId: req.user.id },
      include: [{ model: LeaveType, as: 'leaveType' }],
    });
    return res.json({ data: balances });
  } catch (err) {
    next(err);
  }
});

// GET /api/leaves — List leave requests with scope filtering
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { role, departmentId, id: userId } = req.user;
    let whereClause = {};

    if (role === 'Staff') {
      whereClause.requesterId = userId;
    }

    const leaves = await LeaveRequest.findAll({
      where: whereClause,
      include: [
        { model: User, as: 'requester', attributes: ['id', 'name', 'email', 'departmentId'] },
        { model: LeaveType, as: 'leaveType', attributes: ['id', 'code', 'name'] },
        { model: User, as: 'approver', attributes: ['id', 'name'] },
      ],
      order: [['createdAt', 'DESC']],
    });

    // Manager only sees their department members' leave requests
    const filtered = role === 'Manager'
      ? leaves.filter((l) => l.requester?.departmentId === departmentId)
      : leaves;

    return res.json({ data: filtered });
  } catch (err) {
    next(err);
  }
});

// POST /api/leaves — Create leave request with atomic pending-balance accounting
router.post('/', authenticate, async (req, res, next) => {
  try {
    const { leaveTypeId, startDate, endDate, reason } = req.body;

    if (!leaveTypeId || !startDate || !endDate) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Leave type, start date, and end date are required' }
      });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (end < start) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'End date must be after or equal to start date' }
      });
    }

    // Days calculation (inclusive)
    const daysRequested = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
    const currentYear = start.getFullYear();

    // Check balance
    let balance = await LeaveBalance.findOne({
      where: { userId: req.user.id, leaveTypeId, year: currentYear },
    });

    if (!balance) {
      // Auto-initialize balance if not yet seeded
      balance = await LeaveBalance.create({
        userId: req.user.id,
        leaveTypeId,
        year: currentYear,
        entitledDays: 15,
        usedDays: 0,
        pendingDays: 0,
      });
    }

    const available = balance.entitledDays - balance.usedDays - balance.pendingDays;
    if (available < daysRequested) {
      return res.status(400).json({
        error: {
          code: 'INSUFFICIENT_BALANCE',
          message: `Insufficient leave balance. Requested: ${daysRequested} day(s), Available: ${available} day(s).`
        }
      });
    }

    // Atomically increment pending days
    balance.pendingDays += daysRequested;
    await balance.save();

    const leave = await LeaveRequest.create({
      requesterId: req.user.id,
      leaveTypeId,
      startDate,
      endDate,
      reason: reason || '',
      status: 'PENDING',
    });

    await recordAudit({
      action: 'LEAVE_REQUESTED',
      resource: 'LeaveRequest',
      resourceId: leave.id,
      req,
      details: { startDate, endDate, daysRequested }
    });

    return res.status(201).json({ data: leave });
  } catch (err) {
    next(err);
  }
});

// POST /api/leaves/:id/transition — Workflow Approval / Rejection / Withdrawal
router.post('/:id/transition', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { to, rejectionReason } = req.body;

    const leave = await LeaveRequest.findByPk(id, {
      include: [{ model: User, as: 'requester' }],
    });

    if (!leave) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Leave request not found' } });
    }

    const entityScope = {
      ownerId: leave.requesterId,
      requesterId: leave.requesterId,
      departmentId: leave.requester?.departmentId,
    };

    const transition = workflowEngine.canTransition(
      LEAVE_WORKFLOW,
      leave,
      entityScope,
      req.user,
      to,
      req.body
    );

    const start = new Date(leave.startDate);
    const end = new Date(leave.endDate);
    const days = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
    const year = start.getFullYear();

    const balance = await LeaveBalance.findOne({
      where: { userId: leave.requesterId, leaveTypeId: leave.leaveTypeId, year },
    });

    // Update balances on status change
    if (balance) {
      if (leave.status === 'PENDING' && to === 'APPROVED') {
        balance.pendingDays = Math.max(0, balance.pendingDays - days);
        balance.usedDays += days;
        await balance.save();
      } else if (leave.status === 'PENDING' && (to === 'REJECTED' || to === 'CANCELLED')) {
        balance.pendingDays = Math.max(0, balance.pendingDays - days);
        await balance.save();
      }
    }

    leave.status = to;
    if (to === 'APPROVED' || to === 'REJECTED') {
      leave.approverId = req.user.id;
    }
    if (rejectionReason) {
      leave.rejectionReason = rejectionReason;
    }
    leave.version += 1;
    await leave.save();

    await recordAudit({
      action: `LEAVE_${transition.auditLabel}`,
      resource: 'LeaveRequest',
      resourceId: leave.id,
      req,
      details: { to, days, version: leave.version }
    });

    return res.json({
      message: `Leave request ${to.toLowerCase()}`,
      data: leave,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
