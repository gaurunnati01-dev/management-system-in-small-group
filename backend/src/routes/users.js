const express = require('express');
const { User, AuditLog } = require('../models');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// GET /api/users/me (All authenticated users)
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.id, {
      attributes: ['id', 'name', 'email', 'role', 'teamId', 'createdAt']
    });

    if (!user) {
      return res.status(404).json({
        error: { code: 'NOT_FOUND', message: 'User not found' }
      });
    }

    return res.json({ user });
  } catch (err) {
    next(err);
  }
});

// GET /api/users (Admin only)
router.get('/', authenticate, authorize(['Admin']), async (req, res, next) => {
  try {
    const users = await User.findAll({
      attributes: ['id', 'name', 'email', 'role', 'teamId', 'createdAt'],
      order: [['createdAt', 'DESC']],
    });
    return res.json({ users });
  } catch (err) {
    next(err);
  }
});

// GET /api/users/audit-logs (Admin only)
router.get('/audit-logs', authenticate, authorize(['Admin']), async (req, res, next) => {
  try {
    const logs = await AuditLog.findAll({
      order: [['createdAt', 'DESC']],
      limit: 100,
    });
    return res.json({ logs });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
