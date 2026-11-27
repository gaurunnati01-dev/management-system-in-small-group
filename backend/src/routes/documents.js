const express = require('express');
const { Document, User, Department } = require('../models');
const { authenticate } = require('../middleware/auth');
const { recordAudit } = require('../services/auditService');

const router = express.Router();

// GET /api/documents — List documents accessible to user
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { role, departmentId, id: userId } = req.user;
    const { category } = req.query;

    const allDocs = await Document.findAll({
      include: [
        { model: User, as: 'uploader', attributes: ['id', 'name', 'email', 'role'] },
        { model: Department, as: 'department', attributes: ['id', 'name'] },
      ],
      order: [['createdAt', 'DESC']],
    });

    // Access Scoping:
    // 1. Admin sees all documents
    // 2. Organization visibility: everyone sees
    // 3. Department visibility: members of that department see
    // 4. Private: only uploader sees
    const filtered = allDocs.filter((doc) => {
      if (role === 'Admin') return true;
      if (doc.visibility === 'ORGANIZATION') return true;
      if (doc.visibility === 'DEPARTMENT' && doc.departmentId === departmentId) return true;
      if (doc.uploaderId === userId) return true;
      return false;
    });

    const categoryFiltered = category
      ? filtered.filter((d) => d.category === category)
      : filtered;

    return res.json({
      count: categoryFiltered.length,
      data: categoryFiltered,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/documents/:id — Fetch single document
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;
    const doc = await Document.findByPk(id, {
      include: [
        { model: User, as: 'uploader', attributes: ['id', 'name', 'email', 'role'] },
        { model: Department, as: 'department', attributes: ['id', 'name'] },
      ],
    });

    if (!doc) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Document not found' } });
    }

    const { role, departmentId, id: userId } = req.user;
    const canAccess =
      role === 'Admin' ||
      doc.visibility === 'ORGANIZATION' ||
      (doc.visibility === 'DEPARTMENT' && doc.departmentId === departmentId) ||
      doc.uploaderId === userId;

    if (!canAccess) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'You do not have permission to view this document.' } });
    }

    return res.json({ data: doc });
  } catch (err) {
    next(err);
  }
});

// POST /api/documents — Share a new document with the team
router.post('/', authenticate, async (req, res, next) => {
  try {
    const { title, description, content, fileUrl, category, visibility } = req.body;

    if (!title) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Document title is required' } });
    }

    const doc = await Document.create({
      title,
      description: description || '',
      content: content || '',
      fileUrl: fileUrl || null,
      category: category || 'GENERAL',
      visibility: visibility || 'ORGANIZATION',
      departmentId: req.user.departmentId || null,
      uploaderId: req.user.id,
      version: 1,
    });

    await recordAudit({
      action: 'DOCUMENT_SHARED',
      resource: 'Document',
      resourceId: doc.id,
      req,
      details: { title: doc.title, category: doc.category, visibility: doc.visibility }
    });

    const fullDoc = await Document.findByPk(doc.id, {
      include: [
        { model: User, as: 'uploader', attributes: ['id', 'name', 'email', 'role'] },
        { model: Department, as: 'department', attributes: ['id', 'name'] },
      ],
    });

    return res.status(201).json({ data: fullDoc });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/documents/:id — Delete shared document (Admin or Uploader)
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;
    const doc = await Document.findByPk(id);

    if (!doc) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Document not found' } });
    }

    if (req.user.role !== 'Admin' && doc.uploaderId !== req.user.id) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only the uploader or an admin can delete this document.' } });
    }

    await doc.destroy();

    await recordAudit({
      action: 'DOCUMENT_DELETED',
      resource: 'Document',
      resourceId: id,
      req,
      details: { title: doc.title }
    });

    return res.json({ message: 'Document deleted successfully' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
