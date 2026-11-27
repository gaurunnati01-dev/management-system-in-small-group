const http = require('http');
const app = require('../src/app');
const {
  sequelize,
  User,
  Department,
  Task,
  LeaveType,
  LeaveBalance,
  LeaveRequest,
  Issue,
} = require('../src/models');

describe('Pravāha — Enterprise Integration Test Suite', () => {
  let server;
  let baseUrl;
  let adminToken, mgrToken, staffToken;
  let adminUser, mgrUser, staffUser;
  let createdTaskId, createdLeaveId;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    await sequelize.sync({ force: true });

    // Seed default department & leave types
    await Department.create({ name: 'Engineering' });
    await LeaveType.create({ code: 'VACATION', name: 'Annual Vacation', maxDaysPerYear: 20 });
    await LeaveType.create({ code: 'SICK', name: 'Medical Leave', maxDaysPerYear: 12 });
  });

  afterAll(async () => {
    await sequelize.close();
  });

  async function callApi(path, options = {}) {
    const res = await fetch(`http://127.0.0.1:${server?.address?.()?.port || 5001}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
        ...options.headers,
      },
    });
    const body = await res.json().catch(() => ({}));
    return { status: res.status, body };
  }

  beforeAll((done) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      done();
    });
  });

  afterAll((done) => {
    if (server) server.close(done);
    else done();
  });

  it('1. Register Admin, Manager, and Staff accounts with Department linkage', async () => {
    const resAdmin = await callApi('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Unnati Admin',
        email: 'admin@pravaha.internal',
        password: 'Password123!',
        role: 'Admin',
        departmentId: 1,
      }),
    });
    expect(resAdmin.status).toBe(201);
    adminToken = resAdmin.body.accessToken;
    adminUser = resAdmin.body.user;

    const resMgr = await callApi('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Manager Ravi',
        email: 'ravi@pravaha.internal',
        password: 'Password123!',
        role: 'Manager',
        departmentId: 1,
      }),
    });
    expect(resMgr.status).toBe(201);
    mgrToken = resMgr.body.accessToken;
    mgrUser = resMgr.body.user;

    const resStaff = await callApi('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Developer Ananya',
        email: 'ananya@pravaha.internal',
        password: 'Password123!',
        role: 'Staff',
        departmentId: 1,
      }),
    });
    expect(resStaff.status).toBe(201);
    staffToken = resStaff.body.accessToken;
    staffUser = resStaff.body.user;
  });

  it('2. Manager creates a Task in DRAFT state', async () => {
    const res = await callApi('/api/tasks', {
      method: 'POST',
      token: mgrToken,
      body: JSON.stringify({
        title: 'Implement Database RLS Policies',
        description: 'Configure Row-Level Security for multi-tenant isolation',
        priority: 'HIGH',
      }),
    });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('DRAFT');
    createdTaskId = res.body.data.id;
  });

  it('3. Workflow Engine: Manager assigns task to Staff (DRAFT -> ASSIGNED)', async () => {
    const res = await callApi(`/api/tasks/${createdTaskId}/transition`, {
      method: 'POST',
      token: mgrToken,
      body: JSON.stringify({
        to: 'ASSIGNED',
        assigneeId: staffUser.id,
      }),
    });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ASSIGNED');
    expect(res.body.data.assigneeId).toBe(staffUser.id);
  });

  it('4. BOLA Check: Staff cannot approve their own task (403 Forbidden)', async () => {
    const res = await callApi(`/api/tasks/${createdTaskId}/transition`, {
      method: 'POST',
      token: staffToken,
      body: JSON.stringify({ to: 'COMPLETED' }),
    });

    expect(res.status).toBe(403);
  });

  it('5. Staff starts and submits task with mandatory work note', async () => {
    const resStart = await callApi(`/api/tasks/${createdTaskId}/transition`, {
      method: 'POST',
      token: staffToken,
      body: JSON.stringify({ to: 'IN_PROGRESS' }),
    });
    expect(resStart.status).toBe(200);
    expect(resStart.body.data.status).toBe('IN_PROGRESS');

    // Missing workNote rejected
    const resMissing = await callApi(`/api/tasks/${createdTaskId}/transition`, {
      method: 'POST',
      token: staffToken,
      body: JSON.stringify({ to: 'SUBMITTED' }),
    });
    expect(resMissing.status).toBe(400);

    const resSubmit = await callApi(`/api/tasks/${createdTaskId}/transition`, {
      method: 'POST',
      token: staffToken,
      body: JSON.stringify({ to: 'SUBMITTED', workNote: 'All RLS policies written and tested' }),
    });
    expect(resSubmit.status).toBe(200);
    expect(resSubmit.body.data.status).toBe('SUBMITTED');
  });

  it('6. Manager approves task (SUBMITTED -> COMPLETED)', async () => {
    const res = await callApi(`/api/tasks/${createdTaskId}/transition`, {
      method: 'POST',
      token: mgrToken,
      body: JSON.stringify({ to: 'COMPLETED' }),
    });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('COMPLETED');
  });

  it('7. Leave Module: Staff submits leave request, balance updates atomically', async () => {
    const today = new Date().toISOString().split('T')[0];
    const res = await callApi('/api/leaves', {
      method: 'POST',
      token: staffToken,
      body: JSON.stringify({
        leaveTypeId: 1,
        startDate: today,
        endDate: today,
        reason: 'Conference attendance',
      }),
    });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('PENDING');
    createdLeaveId = res.body.data.id;

    const resBal = await callApi('/api/leaves/balances', {
      token: staffToken,
    });
    expect(resBal.status).toBe(200);
    expect(resBal.body.data[0].pendingDays).toBe(1);
  });

  it('8. Leave Approval: Manager approves leave, shifting pending to used', async () => {
    const res = await callApi(`/api/leaves/${createdLeaveId}/transition`, {
      method: 'POST',
      token: mgrToken,
      body: JSON.stringify({ to: 'APPROVED' }),
    });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('APPROVED');

    const resBal = await callApi('/api/leaves/balances', {
      token: staffToken,
    });
    expect(resBal.body.data[0].pendingDays).toBe(0);
    expect(resBal.body.data[0].usedDays).toBe(1);
  });

  it('9. Issue Tracking: Staff reports a blocking issue linked to task', async () => {
    const res = await callApi('/api/issues', {
      method: 'POST',
      token: staffToken,
      body: JSON.stringify({
        title: 'Staging DB connection timeout',
        type: 'OPERATIONAL',
        severity: 'HIGH',
        linkedTaskId: createdTaskId,
      }),
    });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('OPEN');
  });

  it('10. Admin views Immutable Audit Logs', async () => {
    const res = await callApi('/api/users/audit-logs', {
      token: adminToken,
    });

    expect(res.status).toBe(200);
    expect(res.body.logs.length).toBeGreaterThan(5);
  });

  it('11. Team Document Hub: Manager shares SOP and Staff reads it', async () => {
    const resPost = await callApi('/api/documents', {
      method: 'POST',
      token: mgrToken,
      body: JSON.stringify({
        title: 'Incident Escalation Protocol',
        description: 'Standard operational procedure for high-severity blockers',
        content: '1. File blocker in Pravāha. 2. Tag on-call engineer. 3. Update issue status to RESOLVED once fixed.',
        category: 'SOP',
        visibility: 'ORGANIZATION',
      }),
    });

    expect(resPost.status).toBe(201);
    expect(resPost.body.data.title).toBe('Incident Escalation Protocol');
    const docId = resPost.body.data.id;

    // Staff reads it
    const resGet = await callApi(`/api/documents/${docId}`, {
      token: staffToken,
    });
    expect(resGet.status).toBe(200);
    expect(resGet.body.data.title).toBe('Incident Escalation Protocol');

    // List documents
    const resList = await callApi('/api/documents', {
      token: staffToken,
    });
    expect(resList.status).toBe(200);
    expect(resList.body.data.length).toBeGreaterThan(0);
  });

  it('12. Task Editing: Manager updates task details and saves revision', async () => {
    const resEdit = await callApi(`/api/tasks/${createdTaskId}`, {
      method: 'PATCH',
      token: mgrToken,
      body: JSON.stringify({
        title: 'Implement Database RLS Policies (Verified)',
        description: 'Updated scope with Postgres RLS verification notes',
        priority: 'URGENT',
      }),
    });

    expect(resEdit.status).toBe(200);
    expect(resEdit.body.data.title).toBe('Implement Database RLS Policies (Verified)');
    expect(resEdit.body.data.priority).toBe('URGENT');
    expect(resEdit.body.data.events.some((e) => e.type === 'EDITED')).toBe(true);
  });
});
