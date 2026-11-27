const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { User, RefreshToken } = require('../models');
const { generateTokens, hashToken } = require('../middleware/auth');
const { recordAudit } = require('../services/auditService');

const router = express.Router();
const REFRESH_SECRET = process.env.REFRESH_TOKEN_SECRET || 'dev-refresh-secret-key-super-safe';

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, role, teamId } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Name, email, and password are required' }
      });
    }

    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      return res.status(409).json({
        error: { code: 'USER_EXISTS', message: 'User with this email already exists' }
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const assignedRole = ['Admin', 'Manager', 'Staff'].includes(role) ? role : 'Staff';

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      role: assignedRole,
      departmentId: req.body.departmentId || 1,
      teamId: teamId || 'TEAM-A',
    });

    await recordAudit({
      action: 'USER_REGISTER',
      resource: 'User',
      resourceId: user.id,
      req,
      details: { email: user.email, role: user.role }
    });

    const tokens = await generateTokens(user);

    return res.status(201).json({
      message: 'User registered successfully',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        teamId: user.teamId,
      },
      ...tokens,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Email and password are required' }
      });
    }

    const user = await User.findOne({ where: { email } });
    if (!user) {
      return res.status(401).json({
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' }
      });
    }

    // Check account lockout
    if (user.lockUntil && user.lockUntil > new Date()) {
      return res.status(423).json({
        error: {
          code: 'ACCOUNT_LOCKED',
          message: 'Account is temporarily locked due to excessive failed attempts. Try again later.'
        }
      });
    }

    const passwordValid = await bcrypt.compare(password, user.password);
    if (!passwordValid) {
      user.failedLoginAttempts += 1;
      if (user.failedLoginAttempts >= 5) {
        user.lockUntil = new Date(Date.now() + 15 * 60 * 1000); // lock 15 mins
      }
      await user.save();

      return res.status(401).json({
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' }
      });
    }

    // Reset lockout counters on success
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    const tokens = await generateTokens(user);

    await recordAudit({
      action: 'USER_LOGIN',
      resource: 'User',
      resourceId: user.id,
      req,
      details: { email: user.email }
    });

    return res.json({
      message: 'Login successful',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        teamId: user.teamId,
      },
      ...tokens,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/refresh
router.post('/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({
        error: { code: 'TOKEN_REQUIRED', message: 'Refresh token is required' }
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(refreshToken, REFRESH_SECRET, {
        algorithms: ['HS256'],
        issuer: 'operations-console-api',
        audience: 'operations-console-client',
      });
    } catch (e) {
      return res.status(401).json({
        error: { code: 'INVALID_REFRESH_TOKEN', message: 'Invalid or expired refresh token' }
      });
    }

    const hashed = hashToken(refreshToken);
    const storedToken = await RefreshToken.findOne({
      where: { tokenHash: hashed, userId: decoded.id, revoked: false }
    });

    if (!storedToken || storedToken.expiresAt < new Date()) {
      return res.status(401).json({
        error: { code: 'REVOKED_OR_EXPIRED', message: 'Refresh token is expired or has been revoked' }
      });
    }

    // Revoke old token (token rotation)
    storedToken.revoked = true;
    await storedToken.save();

    const user = await User.findByPk(decoded.id);
    if (!user) {
      return res.status(404).json({ error: { code: 'USER_NOT_FOUND', message: 'User not found' } });
    }

    const newTokens = await generateTokens(user);

    return res.json(newTokens);
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/logout
router.post('/logout', async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (refreshToken) {
      const hashed = hashToken(refreshToken);
      await RefreshToken.update({ revoked: true }, { where: { tokenHash: hashed } });
    }

    return res.json({ message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
