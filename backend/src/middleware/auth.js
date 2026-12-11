const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { RefreshToken } = require('../models');

const resolveSecret = (envVarName) => {
  const val = process.env[envVarName];
  if (val && val.trim().length >= 16) return val.trim();
  if (process.env.NODE_ENV !== 'test') {
    console.warn(`⚠️ ${envVarName} is not configured; using ephemeral runtime secret.`);
  }
  return crypto.randomBytes(32).toString('hex');
};

const JWT_SECRET = resolveSecret('JWT_SECRET');
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '15m';
const REFRESH_SECRET = resolveSecret('REFRESH_TOKEN_SECRET');
const REFRESH_EXPIRES_IN = process.env.REFRESH_TOKEN_EXPIRES_IN || '7d';

const hashToken = (token) => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

const generateTokens = async (user) => {
  const payload = {
    id: user.id,
    email: user.email,
    role: user.role,
    departmentId: user.departmentId || 1,
    teamId: user.teamId,
  };

  const accessToken = jwt.sign(payload, JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: JWT_EXPIRES_IN,
    issuer: 'operations-console-api',
    audience: 'operations-console-client',
  });

  const refreshToken = jwt.sign({ ...payload, jti: crypto.randomUUID() }, REFRESH_SECRET, {
    algorithm: 'HS256',
    expiresIn: REFRESH_EXPIRES_IN,
    issuer: 'operations-console-api',
    audience: 'operations-console-client',
  });

  const hashed = hashToken(refreshToken);
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);

  await RefreshToken.create({
    tokenHash: hashed,
    userId: user.id,
    expiresAt,
    revoked: false,
  });

  return { accessToken, refreshToken };
};

const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication token missing or invalid',
        requestId: req.id,
      }
    });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: 'operations-console-api',
      audience: 'operations-console-client',
    });
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({
      error: {
        code: 'TOKEN_EXPIRED_OR_INVALID',
        message: 'Token has expired or is invalid',
        requestId: req.id,
      }
    });
  }
};

const authorize = (allowedRoles = []) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: { code: 'UNAUTHORIZED', message: 'Authentication required', requestId: req.id }
      });
    }

    if (allowedRoles.length && !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: `Access denied. Role ${req.user.role} does not have required permissions.`,
          requestId: req.id,
        }
      });
    }

    next();
  };
};

module.exports = {
  authenticate,
  authorize,
  generateTokens,
  hashToken,
};
