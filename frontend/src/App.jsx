import React, { useState, useEffect } from 'react';
import { api } from './api';
import Sidebar from './components/Sidebar';
import TasksTab from './components/TasksTab';
import LeavesTab from './components/LeavesTab';
import IssuesTab from './components/IssuesTab';
import DocumentsTab from './components/DocumentsTab';
import DirectoryTab from './components/DirectoryTab';

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [activeTab, setActiveTab] = useState('tasks');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successNotice, setSuccessNotice] = useState(null);

  // Core Data States
  const [tasks, setTasks] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [leaveBalances, setLeaveBalances] = useState([]);
  const [issues, setIssues] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [users, setUsers] = useState([]);
  const [metrics, setMetrics] = useState({});

  // Auth Form State
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [authEmail, setAuthEmail] = useState('admin@company.com');
  const [authPassword, setAuthPassword] = useState('Password123!');
  const [authName, setAuthName] = useState('');
  const [authRole, setAuthRole] = useState('Staff');

  useEffect(() => {
    loadUser();
  }, []);

  const showNotification = (msg) => {
    setSuccessNotice(msg);
    setTimeout(() => setSuccessNotice(null), 4000);
  };

  const loadUser = async () => {
    try {
      if (localStorage.getItem('access_token')) {
        const res = await api.getMe();
        setCurrentUser(res.user);
        await refreshAllData(res.user);
      }
    } catch (e) {
      console.warn('Session expired or offline:', e.message);
      api.clearTokens();
    } finally {
      setLoading(false);
    }
  };

  const refreshAllData = async (user) => {
    try {
      setError(null);
      const [taskRes, leaveRes, balRes, issueRes, docRes, metricRes, usersRes] = await Promise.all([
        api.request('/tasks').catch(() => ({ data: [] })),
        api.request('/leaves').catch(() => ({ data: [] })),
        api.request('/leaves/balances').catch(() => ({ data: [] })),
        api.request('/issues').catch(() => ({ data: [] })),
        api.request('/documents').catch(() => ({ data: [] })),
        api.request('/dashboard/summary').catch(() => ({ metrics: {} })),
        api.request('/users').catch(() => ({ users: [] })),
      ]);

      setTasks(taskRes.data || []);
      setLeaves(leaveRes.data || []);
      setLeaveBalances(balRes.data || []);
      setIssues(issueRes.data || []);
      setDocuments(docRes.data || []);
      setMetrics(metricRes.metrics || {});
      setUsers(usersRes.users || []);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      let res;
      if (isLoginMode) {
        res = await api.login(authEmail, authPassword);
      } else {
        res = await api.register(authName, authEmail, authPassword, authRole, 'Engineering');
      }
      api.setTokens(res.accessToken, res.refreshToken);
      setCurrentUser(res.user);
      await refreshAllData(res.user);
      showNotification(`Welcome back, ${res.user.name}`);
    } catch (err) {
      setError(err.message || 'Authentication failed. Please verify credentials.');
    }
  };

  const handleQuickDemoLogin = async (email, password = 'Password123!') => {
    setIsLoginMode(true);
    setAuthEmail(email);
    setAuthPassword(password);
    setError(null);
    try {
      const res = await api.login(email, password);
      api.setTokens(res.accessToken, res.refreshToken);
      setCurrentUser(res.user);
      await refreshAllData(res.user);
      showNotification(`Signed in as ${res.user.name} (${res.user.role})`);
    } catch (err) {
      setError(err.message || 'Demo login failed.');
    }
  };

  const handleExportCsv = async (domain) => {
    try {
      const base = import.meta.env.VITE_API_BASE_URL || '/api';
      const token = localStorage.getItem('access_token');
      const res = await fetch(`${base}/export/${domain}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Failed to export CSV');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pravaha-${domain}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showNotification(`Exported ${domain} CSV report`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleLogout = async () => {
    await api.logout();
    setCurrentUser(null);
    setTasks([]);
    setLeaves([]);
    setIssues([]);
    setDocuments([]);
    setUsers([]);
  };

  // Task Handlers
  const handleCreateTask = async (taskData) => {
    try {
      setError(null);
      await api.request('/tasks', {
        method: 'POST',
        body: JSON.stringify(taskData),
      });
      await refreshAllData(currentUser);
      showNotification('Task created successfully');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleTransitionTask = async (taskId, body) => {
    try {
      setError(null);
      await api.request(`/tasks/${taskId}/transition`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      await refreshAllData(currentUser);
      showNotification(`Task updated to ${body.to}`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUpdateTask = async (taskId, updates) => {
    try {
      setError(null);
      const res = await api.request(`/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      await refreshAllData(currentUser);
      showNotification('Task changes saved');
      return res.data;
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  // Leave Handlers
  const handleSubmitLeave = async (leaveData) => {
    try {
      setError(null);
      await api.request('/leaves', {
        method: 'POST',
        body: JSON.stringify(leaveData),
      });
      await refreshAllData(currentUser);
      showNotification('Leave request submitted for approval');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleTransitionLeave = async (leaveId, body) => {
    try {
      setError(null);
      await api.request(`/leaves/${leaveId}/transition`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      await refreshAllData(currentUser);
      showNotification(`Leave request marked ${body.to}`);
    } catch (err) {
      setError(err.message);
    }
  };

  // Issue Handlers
  const handleCreateIssue = async (issueData) => {
    try {
      setError(null);
      await api.request('/issues', {
        method: 'POST',
        body: JSON.stringify(issueData),
      });
      await refreshAllData(currentUser);
      showNotification('Blocker logged successfully');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleTransitionIssue = async (issueId, body) => {
    try {
      setError(null);
      await api.request(`/issues/${issueId}/transition`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      await refreshAllData(currentUser);
      showNotification(`Issue marked ${body.to}`);
    } catch (err) {
      setError(err.message);
    }
  };

  // Document Handlers
  const handleShareDocument = async (docData) => {
    try {
      setError(null);
      await api.request('/documents', {
        method: 'POST',
        body: JSON.stringify(docData),
      });
      await refreshAllData(currentUser);
      showNotification('Document published to team hub');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteDocument = async (docId) => {
    try {
      setError(null);
      await api.request(`/documents/${docId}`, {
        method: 'DELETE',
      });
      await refreshAllData(currentUser);
      showNotification('Document removed');
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF6F0] flex items-center justify-center">
        <div className="flex flex-col items-center space-y-3">
          <div className="h-10 w-10 rounded-xl bg-[#1A4D4F] flex items-center justify-center text-[#FAF6F0] font-serif text-xl animate-spin">
            प्र
          </div>
          <span className="text-xs font-serif text-[#52525B]">Loading Pravāha...</span>
        </div>
      </div>
    );
  }

  // Unauthenticated: Sign-in / Sign-up View
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#FAF6F0] flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
        <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
          <div className="h-14 w-14 mx-auto rounded-2xl bg-gradient-to-tr from-[#1A4D4F] to-[#2D7374] flex items-center justify-center text-[#FAF6F0] font-serif text-2xl font-bold shadow-md mb-3">
            प्र
          </div>
          <h1 className="text-3xl font-serif font-bold text-[#1F2421] tracking-tight">Pravāha</h1>
          <p className="text-xs text-[#52525B] mt-1 max-w-xs mx-auto">
            Operational workflow engine designed for small teams and high-accountability groups.
          </p>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
          <div className="bg-[#FFFFFF] py-8 px-6 shadow-sm border border-[#E7DFD5] rounded-2xl sm:px-10">
            {error && (
              <div className="mb-4 bg-[#FDF2F2] border border-[#F8C8C8] text-[#B91C1C] text-xs p-3 rounded-lg flex items-center space-x-2">
                <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleAuth} className="space-y-4 text-xs">
              {!isLoginMode && (
                <div>
                  <label className="block font-semibold text-[#3F3F46] mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ananya Sen"
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    className="w-full bg-[#FAF6F0] border border-[#D5CCC0] rounded-lg p-2.5 text-xs text-[#1F2421]"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold text-[#3F3F46] mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="name@company.com"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  className="w-full bg-[#FAF6F0] border border-[#D5CCC0] rounded-lg p-2.5 text-xs text-[#1F2421]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#3F3F46] mb-1">Password</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••••••"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className="w-full bg-[#FAF6F0] border border-[#D5CCC0] rounded-lg p-2.5 text-xs text-[#1F2421]"
                />
              </div>

              {!isLoginMode && (
                <div>
                  <label className="block font-semibold text-[#3F3F46] mb-1">Organizational Role</label>
                  <select
                    value={authRole}
                    onChange={(e) => setAuthRole(e.target.value)}
                    className="w-full bg-[#FAF6F0] border border-[#D5CCC0] rounded-lg p-2.5 text-xs text-[#1F2421]"
                  >
                    <option value="Staff">Staff (Individual Contributor)</option>
                    <option value="Manager">Manager (Team Reviewer & Lead)</option>
                    <option value="Admin">Admin (Organization Owner)</option>
                  </select>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-[#1A4D4F] hover:bg-[#133A3C] text-[#FAF6F0] font-semibold rounded-lg text-xs shadow-sm transition-colors mt-2"
              >
                {isLoginMode ? 'Sign In to Pravāha' : 'Create Account'}
              </button>
            </form>

            <div className="mt-5 text-center">
              <button
                type="button"
                onClick={() => setIsLoginMode(!isLoginMode)}
                className="text-xs text-[#1A4D4F] hover:underline font-medium"
              >
                {isLoginMode
                  ? "Don't have an account? Sign up"
                  : 'Already registered? Sign in'}
              </button>
            </div>

            {/* Quick Demo Credentials (1-click sign-in) */}
            <div className="mt-6 pt-5 border-t border-[#EAE3D7] text-center">
              <span className="text-[11px] text-[#71717A] uppercase tracking-wider font-semibold block mb-2">
                1-Click Demo Role Sign-In
              </span>
              <div className="flex flex-wrap gap-2 justify-center text-[11px]">
                <button
                  type="button"
                  onClick={() => handleQuickDemoLogin('admin@company.com')}
                  className="px-2.5 py-1 bg-[#FAF6F0] hover:bg-[#EAE2D7] border border-[#D5CCC0] rounded font-medium text-[#1F2421] transition-colors"
                >
                  Admin
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickDemoLogin('ravi@pravaha.internal')}
                  className="px-2.5 py-1 bg-[#FAF6F0] hover:bg-[#EAE2D7] border border-[#D5CCC0] rounded font-medium text-[#1F2421] transition-colors"
                >
                  Manager (Ravi)
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickDemoLogin('ananya@pravaha.internal')}
                  className="px-2.5 py-1 bg-[#FAF6F0] hover:bg-[#EAE2D7] border border-[#D5CCC0] rounded font-medium text-[#1F2421] transition-colors"
                >
                  Staff (Ananya)
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Authenticated Portal
  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#1F2421] font-sans flex flex-col lg:flex-row">
      <Sidebar
        currentUser={currentUser}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        counts={{
          tasks: tasks.length,
          leaves: leaves.length,
          issues: issues.length,
          documents: documents.length,
          users: users.length,
        }}
        onLogout={handleLogout}
        onRefresh={() => refreshAllData(currentUser)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Notification Toast */}
        {successNotice && (
          <div className="fixed bottom-5 right-5 z-50 bg-[#1A4D4F] text-[#FAF6F0] text-sm font-medium px-4 py-2.5 rounded-lg shadow-lg flex items-center space-x-2">
            <svg className="w-4 h-4 text-[#86EFAC]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span>{successNotice}</span>
          </div>
        )}

        {/* Global Error Banner */}
        {error && (
          <div className="px-4 sm:px-6 pt-4 w-full">
            <div className="bg-[#FDF2F2] border border-[#F8C8C8] text-[#B91C1C] text-sm p-3.5 rounded-xl flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>{error}</span>
              </div>
              <button onClick={() => setError(null)} className="text-[#B91C1C] font-semibold text-sm">
                ✕
              </button>
            </div>
          </div>
        )}

        {/* Executive Operations KPI Strip & CSV Export */}
        <div className="px-4 sm:px-6 pt-5 pb-1 w-full">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-white border border-[#E7DFD5] rounded-xl p-3">
              <div className="text-[11px] uppercase tracking-wider text-[#6B665E] font-semibold">Active Tasks</div>
              <div className="text-xl font-bold text-[#1A4D4F] mt-0.5">{metrics.activeTasks ?? tasks.filter((t) => !['COMPLETED', 'CANCELLED'].includes(t.status)).length}</div>
            </div>
            <div className="bg-white border border-[#E7DFD5] rounded-xl p-3">
              <div className="text-[11px] uppercase tracking-wider text-[#6B665E] font-semibold">Overdue SLA</div>
              <div className="text-xl font-bold text-[#B45309] mt-0.5">{metrics.overdueTasks ?? 0}</div>
            </div>
            <div className="bg-white border border-[#E7DFD5] rounded-xl p-3">
              <div className="text-[11px] uppercase tracking-wider text-[#6B665E] font-semibold">Pending Leaves</div>
              <div className="text-xl font-bold text-[#1F2421] mt-0.5">{metrics.pendingLeaves ?? leaves.filter((l) => l.status === 'PENDING').length}</div>
            </div>
            <div className="bg-white border border-[#E7DFD5] rounded-xl p-3">
              <div className="text-[11px] uppercase tracking-wider text-[#6B665E] font-semibold">Open Blockers</div>
              <div className="text-xl font-bold text-[#B91C1C] mt-0.5">{metrics.openIssues ?? issues.filter((i) => !['CLOSED', 'RESOLVED'].includes(i.status)).length}</div>
            </div>
            <div className="bg-white border border-[#E7DFD5] rounded-xl p-3 flex items-center justify-between col-span-2 sm:col-span-1">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#6B665E] font-semibold">Completed</div>
                <div className="text-xl font-bold text-[#15803D] mt-0.5">{metrics.completedTasks ?? tasks.filter((t) => t.status === 'COMPLETED').length}</div>
              </div>
              {['tasks', 'leaves', 'issues'].includes(activeTab) && (
                <button
                  type="button"
                  onClick={() => handleExportCsv(activeTab)}
                  title={`Export ${activeTab} to CSV`}
                  className="px-2.5 py-1.5 rounded-lg bg-[#FAF6F0] hover:bg-[#EAE2D7] border border-[#D5CCC0] text-[11px] font-semibold text-[#1A4D4F] transition-colors"
                >
                  Export CSV
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Main Content Viewport */}
        <main className="flex-1 px-4 sm:px-6 py-4 w-full">
          {activeTab === 'tasks' && (
            <TasksTab
              tasks={tasks}
              users={users}
              currentUser={currentUser}
              onCreateTask={handleCreateTask}
              onTransitionTask={handleTransitionTask}
              onUpdateTask={handleUpdateTask}
            />
          )}

          {activeTab === 'leaves' && (
            <LeavesTab
              leaves={leaves}
              leaveBalances={leaveBalances}
              currentUser={currentUser}
              onSubmitLeave={handleSubmitLeave}
              onTransitionLeave={handleTransitionLeave}
            />
          )}

          {activeTab === 'issues' && (
            <IssuesTab
              issues={issues}
              tasks={tasks}
              currentUser={currentUser}
              onCreateIssue={handleCreateIssue}
              onTransitionIssue={handleTransitionIssue}
            />
          )}

          {activeTab === 'documents' && (
            <DocumentsTab
              documents={documents}
              currentUser={currentUser}
              onShareDocument={handleShareDocument}
              onDeleteDocument={handleDeleteDocument}
            />
          )}

          {activeTab === 'directory' && (
            <DirectoryTab users={users} currentUser={currentUser} />
          )}
        </main>

        {/* Footer */}
        <footer className="border-t border-[#E7DFD5] bg-[#FAF6F0] py-4 px-4 sm:px-6 text-xs text-[#71717A]">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-2">
            <div>Pravāha Workflow Core • Built for High-Integrity Organizations</div>
            <div className="text-xs text-[#A1A1AA]">
              Node.js / Express • SQLite/Postgres Ready • JWT HS256 Token Rotation
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
