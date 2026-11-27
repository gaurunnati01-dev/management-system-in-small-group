require('dotenv').config();
const app = require('./app');
const { sequelize } = require('./models');

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    // Authenticate and sync models with alter: true to automatically migrate new columns in development
    await sequelize.authenticate();
    console.log('Database connection verified successfully.');

    await sequelize.sync();
    console.log('Database synchronized.');

    // Auto-seed baseline Department and LeaveTypes if empty
    const { Department, LeaveType, User, Document } = require('./models');
    const bcrypt = require('bcrypt');
    const deptCount = await Department.count();
    if (deptCount === 0) {
      await Department.create({ name: 'Engineering' });
      await Department.create({ name: 'Operations' });
      console.log('Seeded default departments: Engineering, Operations');
    }

    const engDept = await Department.findOne({ where: { name: 'Engineering' } });
    const demoPassword = process.env.DEMO_SEED_PASSWORD || 'Password123!';
    const demoUsers = [
      { name: 'System Administrator', email: 'admin@company.com', role: 'Admin', departmentId: engDept?.id || 1 },
      { name: 'Ravi Sharma', email: 'ravi@pravaha.internal', role: 'Manager', departmentId: engDept?.id || 1 },
      { name: 'Ananya Sen', email: 'ananya@pravaha.internal', role: 'Staff', departmentId: engDept?.id || 1 },
    ];

    for (const u of demoUsers) {
      const exists = await User.findOne({ where: { email: u.email } });
      if (!exists) {
        const hashedPassword = await bcrypt.hash(demoPassword, 12);
        await User.create({
          name: u.name,
          email: u.email,
          password: hashedPassword,
          role: u.role,
          departmentId: u.departmentId,
        });
        console.log(`Seeded demo user: ${u.email} (${u.role})`);
      }
    }

    const leaveTypeCount = await LeaveType.count();
    if (leaveTypeCount === 0) {
      await LeaveType.create({ code: 'VACATION', name: 'Annual Vacation', maxDaysPerYear: 20, isPaid: true });
      await LeaveType.create({ code: 'SICK', name: 'Medical Leave', maxDaysPerYear: 12, isPaid: true });
      await LeaveType.create({ code: 'PERSONAL', name: 'Personal Leave', maxDaysPerYear: 5, isPaid: true });
      console.log('Seeded default leave types.');
    }

    // Seed default shared team documents if empty
    const docCount = await Document.count();
    if (docCount === 0) {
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
        await Document.create({
          title: 'Engineering Deployment & Security Handbook',
          description: 'Instructions on database migrations, RLS policies, and environment setup.',
          content: 'Production database adheres to strict Row-Level Security isolation. Never store credentials or API keys in code repositories.',
          category: 'HANDBOOK',
          visibility: 'ORGANIZATION',
          uploaderId: adminUser.id,
        });
        console.log('Seeded initial shared team documents.');
      }
    }

    app.listen(PORT, () => {
      console.log(`Role-Based Operations Console API running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

if (process.env.NODE_ENV !== 'test') {
  startServer();
}
