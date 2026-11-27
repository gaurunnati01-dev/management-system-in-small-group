const { AuditLog } = require('../models');

const recordAudit = async ({ action, resource, resourceId = null, req, details = {} }) => {
  try {
    await AuditLog.create({
      action,
      resource,
      resourceId: resourceId ? String(resourceId) : null,
      userId: req?.user?.id || null,
      userEmail: req?.user?.email || null,
      role: req?.user?.role || null,
      details,
      ipAddress: req?.ip || req?.connection?.remoteAddress || 'unknown',
    });
  } catch (error) {
    console.error('Audit logging error:', error.message);
  }
};

module.exports = { recordAudit };
