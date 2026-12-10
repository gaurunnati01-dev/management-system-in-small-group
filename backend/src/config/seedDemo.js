const bcrypt = require('bcrypt');
const {
  Department,
  LeaveType,
  LeaveBalance,
  User,
  Document,
  Task,
  TaskEvent,
  LeaveRequest,
  Issue,
} = require('../models');

async function seedDemoWorkspace() {
  if ((await Department.count()) === 0) {
    await Department.create({ name: 'Engineering' });
    await Department.create({ name: 'Operations' });
  }

  const engDept = await Department.findOne({ where: { name: 'Engineering' } });
  const opsDept = await Department.findOne({ where: { name: 'Operations' } });
  const engDeptId = engDept?.id || 1;
  const opsDeptId = opsDept?.id || engDeptId;

  const demoPassword = process.env.DEMO_SEED_PASSWORD || 'Password123!';
  const demoUsers = [
    { name: 'System Administrator', email: 'admin@company.com', role: 'Admin', departmentId: engDeptId, teamId: 'CORE-OPS' },
    { name: 'Ravi Sharma', email: 'ravi@pravaha.internal', role: 'Manager', departmentId: engDeptId, teamId: 'TEAM-A' },
    { name: 'Ananya Sen', email: 'ananya@pravaha.internal', role: 'Staff', departmentId: engDeptId, teamId: 'TEAM-A' },
    { name: 'Vikram Patel', email: 'vikram@pravaha.internal', role: 'Staff', departmentId: opsDeptId, teamId: 'TEAM-B' },
  ];

  for (const u of demoUsers) {
    const exists = await User.findOne({ where: { email: u.email } });
    if (!exists) {
      const hashedPassword = await bcrypt.hash(demoPassword, 10);
      await User.create({ ...u, password: hashedPassword });
    }
  }

  const adminUser = await User.findOne({ where: { email: 'admin@company.com' } });
  const managerUser = await User.findOne({ where: { email: 'ravi@pravaha.internal' } });
  const staffUser = await User.findOne({ where: { email: 'ananya@pravaha.internal' } });

  if ((await LeaveType.count()) === 0) {
    await LeaveType.create({ code: 'VACATION', name: 'Annual Vacation', maxDaysPerYear: 20, isPaid: true });
    await LeaveType.create({ code: 'SICK', name: 'Medical Leave', maxDaysPerYear: 12, isPaid: true });
    await LeaveType.create({ code: 'PERSONAL', name: 'Personal Leave', maxDaysPerYear: 5, isPaid: true });
  }

  const leaveTypes = await LeaveType.findAll();
  const currentYear = new Date().getFullYear();
  const seededMembers = [adminUser, managerUser, staffUser].filter(Boolean);

  for (const member of seededMembers) {
    for (const lt of leaveTypes) {
      const existingBal = await LeaveBalance.findOne({
        where: { userId: member.id, leaveTypeId: lt.id, year: currentYear },
      });
      if (!existingBal) {
        await LeaveBalance.create({
          userId: member.id,
          leaveTypeId: lt.id,
          year: currentYear,
          entitledDays: lt.maxDaysPerYear,
          usedDays: 0,
          pendingDays: 0,
        });
      }
    }
  }

  if ((await Document.count()) === 0 && adminUser) {
    await Document.create({
      title: 'Organization Operating Standard & Safety Guide',
      description: 'Baseline operational practices and authorization guardrails for all members.',
      content: '1. All workflow transitions require server-side RBAC verification.\n2. Leave requests must be filed at least 24 hours prior to departure.\n3. Report technical blockers under Issues & Blockers with linked tasks.',
      category: 'SOP',
      visibility: 'ORGANIZATION',
      uploaderId: adminUser.id,
    });
    await Document.create({
      title: 'Engineering Deployment & Security Handbook',
      description: 'Database migration standards, JWT rotation rules, and deployment checklist.',
      content: 'Production clusters enforce HS256 JWT rotation, rate-limited authentication routes, and full audit trail logging across task state changes.',
      category: 'HANDBOOK',
      visibility: 'ORGANIZATION',
      uploaderId: adminUser.id,
    });
  }

  if ((await Task.count()) === 0 && adminUser && managerUser && staffUser) {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const inThreeDays = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const t1 = await Task.create({
      title: 'Harden JWT Refresh Rotation & Rate Limit Telemetry',
      description: 'Verify rotating refresh token invalidation on suspicious reuse and add smoke test assertions.',
      status: 'IN_PROGRESS',
      priority: 'HIGH',
      departmentId: engDeptId,
      assigneeId: staffUser.id,
      creatorId: managerUser.id,
      dueDate: inThreeDays,
    });

    const t2 = await Task.create({
      title: 'Audit Department SLA Escalation Thresholds',
      description: 'Configure alert escalation rules for overdue blockers across Engineering and Operations.',
      status: 'SUBMITTED',
      priority: 'URGENT',
      departmentId: engDeptId,
      assigneeId: staffUser.id,
      creatorId: adminUser.id,
      dueDate: tomorrow,
    });

    const t3 = await Task.create({
      title: 'Finalize Quarterly Access Control Review Sheet',
      description: 'Export CSV reports for Manager and Staff scopes and attach audit sign-off.',
      status: 'ASSIGNED',
      priority: 'MED',
      departmentId: engDeptId,
      assigneeId: managerUser.id,
      creatorId: adminUser.id,
      dueDate: yesterday,
    });

    await Task.create({
      title: 'Publish Onboarding SOP & Incident Runbook',
      description: 'Shared baseline compliance documentation for new hires across Engineering.',
      status: 'COMPLETED',
      priority: 'LOW',
      departmentId: engDeptId,
      assigneeId: staffUser.id,
      creatorId: managerUser.id,
      dueDate: tomorrow,
    });

    await TaskEvent.bulkCreate([
      { taskId: t1.id, actorId: managerUser.id, type: 'CREATED', toValue: 'ASSIGNED', note: 'Assigned sprint security objective.' },
      { taskId: t1.id, actorId: staffUser.id, type: 'STATUS_CHANGED', fromValue: 'ASSIGNED', toValue: 'IN_PROGRESS', note: 'Started integration verification.' },
      { taskId: t2.id, actorId: staffUser.id, type: 'STATUS_CHANGED', fromValue: 'IN_PROGRESS', toValue: 'SUBMITTED', note: 'Ready for manager review.' },
      { taskId: t3.id, actorId: adminUser.id, type: 'CREATED', toValue: 'ASSIGNED', note: 'Quarterly compliance check.' },
    ]);

    if ((await Issue.count()) === 0) {
      await Issue.create({
        title: 'Database Connection Pool Saturation Under Peak Exports',
        description: 'Simultaneous CSV report downloads spike connection count during morning standup window.',
        type: 'OPERATIONAL',
        severity: 'HIGH',
        status: 'IN_REVIEW',
        reporterId: staffUser.id,
        assigneeId: managerUser.id,
        departmentId: engDeptId,
        linkedTaskId: t1.id,
      });
      await Issue.create({
        title: 'Staging SMTP Relay Intermittent Timeout',
        description: 'Notification digest webhook occasionally times out after 5s on staging cluster.',
        type: 'RESOURCE',
        severity: 'MED',
        status: 'OPEN',
        reporterId: managerUser.id,
        assigneeId: adminUser.id,
        departmentId: engDeptId,
        linkedTaskId: t2.id,
      });
    }

    if ((await LeaveRequest.count()) === 0 && leaveTypes.length > 0) {
      const start = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const end = new Date(Date.now() + 9 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      await LeaveRequest.create({
        requesterId: staffUser.id,
        leaveTypeId: leaveTypes[0].id,
        startDate: start,
        endDate: end,
        reason: 'Family milestone travel (handover checklist linked on Task #2).',
        status: 'PENDING',
      });
    }
  }
}

module.exports = { seedDemoWorkspace };
