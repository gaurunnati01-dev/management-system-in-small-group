const express = require('express');
const { OperationRecord, User } = require('../models');
const { authenticate, authorize } = require('../middleware/auth');
const { recordAudit } = require('../services/auditService');

const router = express.Router();

// GET /api/records
// Admin: all records
// Manager: records for their team
// Staff: only records they created
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { role, teamId, id: userId } = req.user;
    let queryOptions = {
      include: [{ model: User, attributes: ['id', 'name', 'email', 'role', 'teamId'] }],
      order: [['createdAt', 'DESC']],
    };

    if (role === 'Admin') {
      // Full view across all teams
    } else if (role === 'Manager') {
      // Team-scoped view
      queryOptions.where = { teamId };
    } else if (role === 'Staff') {
      // Self-scoped view
      queryOptions.where = { userId };
    }

    const records = await OperationRecord.findAll(queryOptions);

    return res.json({
      role,
      scope: role === 'Admin' ? 'GLOBAL' : role === 'Manager' ? `TEAM:${teamId}` : `USER:${userId}`,
      count: records.length,
      data: records,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/records (Admin, Manager, Staff can create)
router.post('/', authenticate, async (req, res, next) => {
  try {
    const { title, description, category } = req.body;

    if (!title) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Record title is required' }
      });
    }

    // Mass assignment prevention: explicitly assign user fields
    const record = await OperationRecord.create({
      title,
      description: description || '',
      category: category || 'General',
      status: 'PENDING',
      userId: req.user.id,
      teamId: req.user.teamId || 'TEAM-A',
    });

    await recordAudit({
      action: 'RECORD_CREATE',
      resource: 'OperationRecord',
      resourceId: record.id,
      req,
      details: { title: record.title, teamId: record.teamId }
    });

    return res.status(201).json({
      message: 'Record created successfully',
      data: record,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/records/:id/status (Approval/Rejection)
// Only Admin and Manager can approve/reject. Managers can only approve records of their team!
router.patch('/:id/status', authenticate, authorize(['Admin', 'Manager']), async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['PENDING', 'APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Status must be PENDING, APPROVED, or REJECTED' }
      });
    }

    const record = await OperationRecord.findByPk(id);
    if (!record) {
      return res.status(404).json({
        error: { code: 'NOT_FOUND', message: 'Operation record not found' }
      });
    }

    // Object-level authorization (Prevent BOLA/IDOR)
    if (req.user.role === 'Manager' && record.teamId !== req.user.teamId) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'Managers can only approve or change status of records belonging to their own team.'
        }
      });
    }

    const oldStatus = record.status;
    record.status = status;
    await record.save();

    await recordAudit({
      action: 'RECORD_STATUS_UPDATE',
      resource: 'OperationRecord',
      resourceId: record.id,
      req,
      details: { oldStatus, newStatus: status }
    });

    return res.json({
      message: `Record status updated to ${status}`,
      data: record,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
