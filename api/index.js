const path = require('path');
const fs = require('fs');
const app = require('../backend/src/app');
const { sequelize, Department, LeaveType, User, Document } = require('../backend/src/models');
const bcrypt = require('bcrypt');

let initPromise = null;

async function ensureInitialized() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    await sequelize.authenticate();
    await sequelize.sync();

    if ((await Department.count()) === 0) {
      await Department.create({ name: 'Engineering' });
      await Department.create({ name: 'Operations' });
    }
    const engDept = await Department.findOne({ where: { name: 'Engineering' } });
    const demoPassword = process.env.DEMO_SEED_PASSWORD || 'Password123!';
    const demoUsers = [
      { name: 'System Administrator', email: 'admin@company.com', role: 'Admin', departmentId: engDept?.id || 1 },
      { name: 'Ravi Sharma', email: 'ravi@pravaha.internal', role: 'Manager', departmentId: engDept?.id || 1 },
      { name: 'Ananya Sen', email: 'ananya@pravaha.internal', role: 'Staff', departmentId: engDept?.id || 1 },
    ];
    for (const u of demoUsers) {
      if (!(await User.findOne({ where: { email: u.email } }))) {
        const hashedPassword = await bcrypt.hash(demoPassword, 10);
        await User.create({ ...u, password: hashedPassword });
      }
    }
    if ((await LeaveType.count()) === 0) {
      await LeaveType.create({ code: 'VACATION', name: 'Annual Vacation', maxDaysPerYear: 20, isPaid: true });
      await LeaveType.create({ code: 'SICK', name: 'Medical Leave', maxDaysPerYear: 12, isPaid: true });
      await LeaveType.create({ code: 'PERSONAL', name: 'Personal Leave', maxDaysPerYear: 5, isPaid: true });
    }
    if ((await Document.count()) === 0) {
      const adminUser = await User.findOne({ where: { role: 'Admin' } });
      if (adminUser) {
        await Document.create({
          title: 'Organization Operating Standard & Safety Guide',
          description: 'Baseline operational practices and safety protocol for all members.',
          content: '1. All code changes require server-side authorization checks.\n2. Leave requests must be submitted at least 24 hours in advance.\n3. Report technical blockers immediately under the Issues tab.',
          category: 'SOP',
          visibility: 'ORGANIZATION',
          uploaderId: adminUser.id,
        });
      }
    }
  })().catch((err) => {
    initPromise = null;
    throw err;
  });
  return initPromise;
}

module.exports = async (req, res) => {
  await ensureInitialized();
  return app(req, res);
};
