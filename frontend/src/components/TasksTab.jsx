import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { formatRelativeTime, formatFullDate, getAvatarColors, getInitials } from '../utils/humanize';

// ─── Helper: Status pill ────────────────────────────────────────────────────
function StatusPill({ status, overdue }) {
  const map = {
    DRAFT:       'bg-stone-100 text-stone-600 border-stone-200',
    ASSIGNED:    'bg-sky-50 text-sky-700 border-sky-200',
    IN_PROGRESS: 'bg-amber-50 text-amber-700 border-amber-200',
    SUBMITTED:   'bg-violet-50 text-violet-700 border-violet-200',
    COMPLETED:   'bg-emerald-50 text-emerald-700 border-emerald-200',
    CANCELLED:   'bg-red-50 text-red-500 border-red-200',
  };
  const labels = {
    DRAFT: 'Draft', ASSIGNED: 'Assigned', IN_PROGRESS: 'In Progress',
    SUBMITTED: 'In Review', COMPLETED: 'Completed', CANCELLED: 'Cancelled',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${overdue ? 'bg-red-50 text-red-700 border-red-300' : (map[status] || 'bg-gray-100 text-gray-600 border-gray-200')}`}>
      {overdue ? '⚠ Overdue' : (labels[status] || status)}
    </span>
  );
}

// ─── Helper: Priority badge ─────────────────────────────────────────────────
function PriorityBadge({ priority }) {
  const map = {
    LOW:    'text-stone-500 bg-stone-50 border-stone-200',
    MED:    'text-blue-700 bg-blue-50 border-blue-200',
    HIGH:   'text-orange-700 bg-orange-50 border-orange-200',
    URGENT: 'text-red-700 bg-red-50 border-red-300 font-bold',
  };
  return (
    <span className={`px-2 py-0.5 rounded text-xs font-semibold uppercase tracking-wide border ${map[priority] || 'text-gray-600 bg-gray-50 border-gray-200'}`}>
      {priority}
    </span>
  );
}

// ─── Avatar with name ───────────────────────────────────────────────────────
function UserChip({ user, label }) {
  if (!user) return <span className="text-xs text-stone-400 italic">{label || 'Unassigned'}</span>;
  const colors = getAvatarColors(user.name);
  return (
    <div className="flex items-center gap-2">
      <div className={`h-6 w-6 rounded-full ${colors.bg} ${colors.text} flex items-center justify-center text-xs font-bold flex-shrink-0`}>
        {getInitials(user.name)}
      </div>
      <span className="text-xs font-medium text-stone-800 truncate max-w-[100px]">{user.name}</span>
    </div>
  );
}

// ─── Task Detail Modal ──────────────────────────────────────────────────────
function TaskDetailModal({ task: initialTask, users, currentUser, onClose, onTransition, onUpdate }) {
  const [task, setTask] = useState(initialTask);
  const [loadingDetails, setLoadingDetails] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Edit form state
  const [editTitle, setEditTitle] = useState(initialTask.title || '');
  const [editDesc, setEditDesc] = useState(initialTask.description || '');
  const [editPriority, setEditPriority] = useState(initialTask.priority || 'MED');
  const [editDueDate, setEditDueDate] = useState(
    initialTask.dueDate ? new Date(initialTask.dueDate).toISOString().split('T')[0] : ''
  );
  const [editAssigneeId, setEditAssigneeId] = useState(initialTask.assigneeId || '');

  // Server-driven action panel state
  const [activePanel, setActivePanel] = useState(null); // 'done' | 'reject' | 'assign' | null
  const [panelNote, setPanelNote] = useState('');
  const [assigneeId, setAssigneeId] = useState(initialTask.assigneeId || '');
  const [transitioning, setTransitioning] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingDetails(true);
    api.request(`/tasks/${initialTask.id}`)
      .then((res) => {
        if (active && res?.data) {
          setTask(res.data);
          setEditTitle(res.data.title || '');
          setEditDesc(res.data.description || '');
          setEditPriority(res.data.priority || 'MED');
          setEditDueDate(res.data.dueDate ? new Date(res.data.dueDate).toISOString().split('T')[0] : '');
          setEditAssigneeId(res.data.assigneeId || '');
          setAssigneeId(res.data.assigneeId || '');
        }
      })
      .catch(() => {})
      .finally(() => { if (active) setLoadingDetails(false); });
    return () => { active = false; };
  }, [initialTask.id]);

  const isManagerOrAdmin = currentUser?.role === 'Manager' || currentUser?.role === 'Admin';
  const isAssignedToMe = task.assigneeId === currentUser?.id;
  const canEdit = (isManagerOrAdmin || isAssignedToMe) && task.status !== 'CANCELLED' && task.status !== 'COMPLETED';

  const doTransition = async (to, extra = {}) => {
    setTransitioning(true);
    try {
      await onTransition(task.id, { to, ...extra });
      onClose();
    } finally {
      setTransitioning(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editTitle.trim()) return;
    setSaving(true);
    try {
      const payload = isManagerOrAdmin
        ? { title: editTitle.trim(), description: editDesc, priority: editPriority, dueDate: editDueDate || null, assigneeId: editAssigneeId || null }
        : { description: editDesc };
      const updated = await onUpdate(task.id, payload);
      if (updated) setTask(updated);
      setIsEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const latestNote = task.workNote || task.events?.slice().reverse().find((e) => e.note)?.note;

  // Server-driven transitions from GET /api/tasks/:id
  const transitions = task.availableTransitions || [];

  // Waiting message per status
  const waitingMessage = {
    SUBMITTED: 'Waiting for manager review…',
    COMPLETED: 'This task is complete.',
    CANCELLED: 'This task has been cancelled.',
    DRAFT: 'Task is in draft — waiting to be assigned.',
  }[task.status];

  // Determine which transitions are present
  const acceptTransition = transitions.find((t) => t.to === 'IN_PROGRESS' && t.label === 'Accept');
  const doneTransition = transitions.find((t) => t.to === 'SUBMITTED');
  const approveTransition = transitions.find((t) => t.to === 'COMPLETED');
  const rejectTransition = transitions.find((t) => t.to === 'IN_PROGRESS' && t.label === 'Reject');
  const assignTransition = transitions.find((t) => t.to === 'ASSIGNED');
  const cancelTransition = transitions.find((t) => t.to === 'CANCELLED');

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl border border-stone-200 max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="px-6 py-5 border-b border-stone-100 flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-2">
              <PriorityBadge priority={task.priority} />
              <StatusPill status={task.status} overdue={task.isOverdue} />
              <span className="text-xs text-stone-400 font-mono">Task #{task.id?.slice(0, 8)}</span>
            </div>
            <h2 className="font-serif text-xl font-semibold text-stone-900 leading-snug">{task.title}</h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {canEdit && !isEditing && (
              <button
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1A4D4F] bg-[#E8F0EE] hover:bg-[#D5E6E3] rounded-lg border border-[#CCDCDA] transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
                Edit
              </button>
            )}
            <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center text-stone-400 hover:bg-stone-100">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {isEditing ? (
            <form id="edit-task-form" onSubmit={handleSaveEdit} className="space-y-4">
              {isManagerOrAdmin && (
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1.5">Task Title *</label>
                  <input
                    type="text"
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-sm text-stone-900 focus:ring-2 focus:ring-teal-600 focus:border-transparent"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1.5">
                  Description & Progress Notes
                </label>
                <textarea
                  rows={4}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  placeholder="Add requirements, deliverables, or progress updates..."
                  className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-sm text-stone-900 focus:ring-2 focus:ring-teal-600 focus:border-transparent resize-y"
                />
              </div>

              {isManagerOrAdmin && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-stone-600 mb-1.5">Priority</label>
                    <select
                      value={editPriority}
                      onChange={(e) => setEditPriority(e.target.value)}
                      className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-sm text-stone-800 focus:ring-2 focus:ring-teal-600"
                    >
                      <option value="LOW">Low</option>
                      <option value="MED">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="URGENT">Urgent</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-600 mb-1.5">Due Date</label>
                    <input
                      type="date"
                      value={editDueDate}
                      onChange={(e) => setEditDueDate(e.target.value)}
                      className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-sm text-stone-800 focus:ring-2 focus:ring-teal-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-600 mb-1.5">Assignee</label>
                    <select
                      value={editAssigneeId}
                      onChange={(e) => setEditAssigneeId(e.target.value)}
                      className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-sm text-stone-800 focus:ring-2 focus:ring-teal-600"
                    >
                      <option value="">Unassigned</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} ({u.role})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 rounded-lg border border-stone-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-medium bg-[#1A4D4F] hover:bg-[#133A3C] text-white rounded-lg shadow-sm disabled:opacity-60"
                >
                  {saving ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          ) : (
            <>
              {/* Description */}
              <div>
                <div className="text-xs font-medium text-stone-500 mb-1.5">Description</div>
                <p className="text-sm text-stone-700 leading-relaxed whitespace-pre-wrap">
                  {task.description || <span className="text-stone-400 italic">No description provided.</span>}
                </p>
              </div>

              {/* Key Details Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-stone-50 p-4 rounded-xl border border-stone-200/70">
                <div>
                  <div className="text-xs font-medium text-stone-500 mb-1">Assigned To</div>
                  <UserChip user={task.assignee} label="Unassigned" />
                </div>
                <div>
                  <div className="text-xs font-medium text-stone-500 mb-1">Assigned By</div>
                  <UserChip user={task.creator} label="Unknown" />
                </div>
                <div>
                  <div className="text-xs font-medium text-stone-500 mb-1">Department</div>
                  <span className="text-sm text-stone-800">{task.department?.name || 'General'}</span>
                </div>
                <div>
                  <div className="text-xs font-medium text-stone-500 mb-1">Due Date</div>
                  <span className={`text-sm font-medium ${task.isOverdue ? 'text-red-600' : 'text-stone-800'}`}>
                    {task.dueDate ? formatFullDate(task.dueDate) : 'Open deadline'}
                  </span>
                </div>
                <div>
                  <div className="text-xs font-medium text-stone-500 mb-1">Created</div>
                  <span className="text-sm text-stone-800">{formatFullDate(task.createdAt)}</span>
                </div>
                <div>
                  <div className="text-xs font-medium text-stone-500 mb-1">Revision</div>
                  <span className="text-sm text-stone-800">v{task.version || 1}</span>
                </div>
              </div>

              {/* Work / Feedback Note */}
              {latestNote && (
                <div className="bg-violet-50 border border-violet-200 rounded-xl p-4">
                  <div className="text-xs font-medium text-violet-700 mb-1">Latest Work / Feedback Note</div>
                  <p className="text-sm text-violet-900 leading-relaxed">{latestNote}</p>
                </div>
              )}

              {/* Event History */}
              <div>
                <div className="text-xs font-medium text-stone-500 mb-3">Activity Timeline</div>
                {loadingDetails ? (
                  <div className="text-xs text-stone-400">Loading activity history...</div>
                ) : task.events && task.events.length > 0 ? (
                  <div className="space-y-3">
                    {task.events.slice().reverse().map((ev, i) => (
                      <div key={ev.id || i} className="flex gap-3">
                        <div className="flex flex-col items-center">
                          <div className="w-2 h-2 rounded-full bg-teal-600 mt-1.5 flex-shrink-0" />
                          {i < task.events.length - 1 && <div className="w-px flex-1 bg-stone-200 mt-1" />}
                        </div>
                        <div className="pb-2">
                          <div className="text-sm text-stone-800 font-medium">
                            {ev.fromValue && ev.toValue
                              ? `${ev.fromValue} → ${ev.toValue}`
                              : (ev.type || 'Updated').replace(/_/g, ' ')}
                          </div>
                          {ev.note && <div className="text-xs text-stone-600 mt-0.5">{ev.note}</div>}
                          <div className="text-xs text-stone-400 mt-0.5">
                            {ev.actor?.name || 'System'} · {formatRelativeTime(ev.createdAt)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-stone-400 italic">No workflow transitions recorded yet.</div>
                )}
              </div>
            </>
          )}

          {/* ── Inline Action Panels (server-driven) ── */}
          {activePanel === 'done' && (
            <div className="bg-violet-50 border border-violet-200 rounded-xl p-4 space-y-3">
              <div className="text-xs font-semibold text-violet-700">Mark as Done</div>
              <p className="text-xs text-violet-600">Optionally summarise what was completed before passing to review.</p>
              <textarea
                rows={3}
                placeholder="e.g. All tests passing; PR merged to staging."
                value={panelNote}
                onChange={e => setPanelNote(e.target.value)}
                className="w-full bg-white border border-violet-300 rounded-lg px-3 py-2 text-xs text-stone-800 focus:ring-2 focus:ring-violet-500 resize-none"
              />
              <div className="flex gap-2 justify-end">
                <button onClick={() => setActivePanel(null)} className="px-3 py-1.5 text-xs text-stone-500 hover:bg-stone-100 rounded-lg border border-stone-200">Cancel</button>
                <button
                  disabled={transitioning}
                  onClick={() => doTransition('SUBMITTED', panelNote.trim() ? { workNote: panelNote } : {})}
                  className="px-3 py-1.5 text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white rounded-lg disabled:opacity-60"
                >
                  {transitioning ? 'Submitting…' : 'Mark Done'}
                </button>
              </div>
            </div>
          )}

          {activePanel === 'reject' && (
            <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 space-y-3">
              <div className="text-xs font-semibold text-orange-700">Reject & Send Back</div>
              <p className="text-xs text-orange-600">Describe what needs to be revised before this task can be approved.</p>
              <textarea
                rows={3}
                required
                placeholder="e.g. Test coverage for edge cases is missing."
                value={panelNote}
                onChange={e => setPanelNote(e.target.value)}
                className="w-full bg-white border border-orange-300 rounded-lg px-3 py-2 text-xs text-stone-800 focus:ring-2 focus:ring-orange-500 resize-none"
              />
              <div className="flex gap-2 justify-end">
                <button onClick={() => setActivePanel(null)} className="px-3 py-1.5 text-xs text-stone-500 hover:bg-stone-100 rounded-lg border border-stone-200">Cancel</button>
                <button
                  disabled={transitioning || !panelNote.trim()}
                  onClick={() => { if (panelNote.trim()) doTransition('IN_PROGRESS', { rejectionReason: panelNote }); }}
                  className="px-3 py-1.5 text-xs font-semibold bg-orange-600 hover:bg-orange-700 text-white rounded-lg disabled:opacity-60"
                >
                  {transitioning ? 'Sending…' : 'Send Back for Rework'}
                </button>
              </div>
            </div>
          )}

          {activePanel === 'assign' && (
            <div className="bg-sky-50 border border-sky-200 rounded-xl p-4 space-y-3">
              <div className="text-xs font-semibold text-sky-700">Assign Task</div>
              <select
                value={assigneeId}
                onChange={e => setAssigneeId(e.target.value)}
                className="w-full bg-white border border-sky-300 rounded-lg px-3 py-2 text-xs text-stone-800 focus:ring-2 focus:ring-sky-500"
              >
                <option value="">Select team member</option>
                {users.map(u => (
                  <option key={u.id} value={u.id}>
                    {u.name} · {u.role} ({u.department?.name || 'General'})
                  </option>
                ))}
              </select>
              <div className="flex gap-2 justify-end">
                <button onClick={() => setActivePanel(null)} className="px-3 py-1.5 text-xs text-stone-500 hover:bg-stone-100 rounded-lg border border-stone-200">Cancel</button>
                <button
                  disabled={transitioning || !assigneeId}
                  onClick={() => { if (assigneeId) doTransition('ASSIGNED', { assigneeId }); }}
                  className="px-3 py-1.5 text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white rounded-lg disabled:opacity-60"
                >
                  {transitioning ? 'Assigning…' : 'Assign'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer — Server-driven workflow actions */}
        <div className="p-4 border-t border-stone-100 bg-stone-50 rounded-b-2xl">
          {loadingDetails ? (
            <div className="text-xs text-stone-400 text-right">Loading actions…</div>
          ) : transitions.length === 0 && !isEditing ? (
            <div className="text-xs text-stone-400 italic text-center py-1">
              {waitingMessage || 'No actions available.'}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2 justify-end">
              {/* Accept — Staff ASSIGNED → IN_PROGRESS */}
              {acceptTransition && activePanel === null && (
                <button
                  disabled={transitioning}
                  onClick={() => doTransition('IN_PROGRESS')}
                  className="px-4 py-2 text-sm font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-lg border border-amber-200 disabled:opacity-60"
                >
                  ✓ Accept Task
                </button>
              )}

              {/* Done — Staff IN_PROGRESS → SUBMITTED (optional note panel) */}
              {doneTransition && activePanel === null && (
                <button
                  onClick={() => { setActivePanel('done'); setPanelNote(''); }}
                  className="px-4 py-2 text-sm font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 rounded-lg border border-violet-200"
                >
                  ✓ Mark Done
                </button>
              )}

              {/* Assign — DRAFT → ASSIGNED (Manager/Admin) */}
              {assignTransition && activePanel === null && (
                <button
                  onClick={() => setActivePanel('assign')}
                  className="px-4 py-2 text-sm font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-lg border border-sky-200"
                >
                  Assign Task
                </button>
              )}

              {/* Approve — SUBMITTED → COMPLETED (Manager/Admin) */}
              {approveTransition && activePanel === null && (
                <button
                  disabled={transitioning}
                  onClick={() => doTransition('COMPLETED')}
                  className="px-4 py-2 text-sm font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg border border-emerald-200 disabled:opacity-60"
                >
                  ✓ Approve
                </button>
              )}

              {/* Reject — SUBMITTED → IN_PROGRESS (Manager/Admin) */}
              {rejectTransition && activePanel === null && (
                <button
                  onClick={() => { setActivePanel('reject'); setPanelNote(''); }}
                  className="px-4 py-2 text-sm font-semibold text-orange-700 bg-orange-50 hover:bg-orange-100 rounded-lg border border-orange-200"
                >
                  Reject
                </button>
              )}

              {/* Cancel — destructive (Manager/Admin only) */}
              {cancelTransition && activePanel === null && (
                <button
                  disabled={transitioning}
                  onClick={() => doTransition('CANCELLED')}
                  className="px-4 py-2 text-sm text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg border border-stone-200 hover:border-red-200 disabled:opacity-60"
                >
                  Cancel Task
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Main: TasksTab ─────────────────────────────────────────────────────────
export default function TasksTab({ tasks, users, currentUser, onCreateTask, onTransitionTask, onUpdateTask }) {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [filterPriority, setFilterPriority] = useState('ALL');

  // Role-scoped default: Manager lands on Review Queue, Staff lands on Active
  const defaultFilter = currentUser?.role === 'Manager'
    ? 'SUBMITTED'
    : currentUser?.role === 'Staff'
    ? 'ACTIVE'
    : 'ALL';
  const [filterStatus, setFilterStatus] = useState(defaultFilter);

  // Create form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('MED');
  const [dueDate, setDueDate] = useState('');
  const [assigneeId, setAssigneeId] = useState('');

  const canCreateTask = currentUser?.role === 'Admin' || currentUser?.role === 'Manager';
  const isManagerOrAdmin = currentUser?.role === 'Manager' || currentUser?.role === 'Admin';

  const filteredTasks = tasks.filter(t => {
    if (filterPriority !== 'ALL' && t.priority !== filterPriority) return false;
    if (filterStatus === 'ALL') return true;
    if (filterStatus === 'ACTIVE') return ['ASSIGNED', 'IN_PROGRESS'].includes(t.status);
    if (t.status !== filterStatus) return false;
    return true;
  });

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onCreateTask({ title, description, priority, dueDate: dueDate || null, assigneeId: assigneeId || null });
    setTitle(''); setDescription(''); setPriority('MED'); setDueDate(''); setAssigneeId('');
    setShowCreateModal(false);
  };

  const handleTransition = async (taskId, body) => {
    await onTransitionTask(taskId, body);
    setSelectedTask(null);
  };

  const statusCounts = tasks.reduce((acc, t) => {
    acc[t.status] = (acc[t.status] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h2 className="text-2xl font-serif font-semibold text-stone-900">Tasks & Delegation</h2>
          <p className="text-sm text-stone-500 mt-1">Track assignments from creation through review and final approval.</p>
        </div>
        {canCreateTask && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 bg-teal-800 hover:bg-teal-900 text-white text-sm font-medium px-4 py-2 rounded-lg shadow-sm transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            New Task
          </button>
        )}
      </div>

      {/* Quick Stats */}
      {tasks.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {[
            { label: 'In Progress', key: 'IN_PROGRESS', color: 'text-amber-700 bg-amber-50 border-amber-200' },
            { label: 'In Review', key: 'SUBMITTED', color: 'text-violet-700 bg-violet-50 border-violet-200' },
            { label: 'Completed', key: 'COMPLETED', color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
            { label: 'Overdue', key: '_overdue', color: 'text-red-700 bg-red-50 border-red-200' },
          ].map(({ label, key, color }) => {
            const count = key === '_overdue' ? tasks.filter(t => t.isOverdue).length : (statusCounts[key] || 0);
            if (!count) return null;
            return (
              <span key={key} className={`text-xs font-semibold px-3 py-1.5 rounded-full border ${color}`}>
                {count} {label}
              </span>
            );
          })}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap gap-2 items-center">
        <span className="text-xs font-bold uppercase tracking-wider text-stone-400 mr-1">Filter:</span>
        {['ALL', 'ACTIVE', 'DRAFT', 'ASSIGNED', 'IN_PROGRESS', 'SUBMITTED', 'COMPLETED'].map(s => {
          const count = s === 'ACTIVE'
            ? tasks.filter(t => ['ASSIGNED', 'IN_PROGRESS'].includes(t.status)).length
            : s !== 'ALL' ? (statusCounts[s] || 0) : null;
          const label = {
            ALL: 'All', ACTIVE: 'Active', DRAFT: 'Draft',
            ASSIGNED: 'Assigned', IN_PROGRESS: 'In Progress',
            SUBMITTED: 'In Review', COMPLETED: 'Completed',
          }[s] || s;
          return (
            <button
              key={s}
              onClick={() => setFilterStatus(s)}
              className={`px-3 py-1 text-xs font-semibold rounded-full border transition-colors ${
                filterStatus === s ? 'bg-teal-800 text-white border-teal-800' : 'bg-white text-stone-500 border-stone-200 hover:border-stone-300'
              }`}
            >
              {label}
              {count ? <span className="ml-1 opacity-60">({count})</span> : null}
            </button>
          );
        })}
        <select
          value={filterPriority}
          onChange={e => setFilterPriority(e.target.value)}
          className="ml-auto text-xs bg-white border border-stone-200 rounded-lg px-2.5 py-1.5 text-stone-700 focus:ring-1 focus:ring-teal-600"
        >
          <option value="ALL">All Priorities</option>
          <option value="URGENT">Urgent</option>
          <option value="HIGH">High</option>
          <option value="MED">Medium</option>
          <option value="LOW">Low</option>
        </select>
      </div>

      {/* Task Table */}
      <div className="bg-white rounded-xl border border-stone-200 shadow-sm overflow-hidden">
        {filteredTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center px-4">
            <div className="w-12 h-12 rounded-full bg-stone-100 flex items-center justify-center mb-4">
              <svg className="w-6 h-6 text-stone-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            </div>
            <p className="text-sm font-serif font-semibold text-stone-700">No tasks found</p>
            <p className="text-xs text-stone-400 mt-1 max-w-xs">
              {filterStatus === 'ALL' && filterPriority === 'ALL'
                ? 'No tasks have been created yet. Create the first task to start delegating work.'
                : 'Try adjusting the filters to see more results.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50">
                  <th className="py-3 px-4 text-xs font-medium text-stone-500">Task</th>
                  <th className="py-3 px-3 text-xs font-medium text-stone-500">Priority</th>
                  <th className="py-3 px-3 text-xs font-medium text-stone-500">Status</th>
                  <th className="py-3 px-4 text-xs font-medium text-stone-500">Assigned To</th>
                  <th className="py-3 px-4 text-xs font-medium text-stone-500">Assigned By</th>
                  <th className="py-3 px-3 text-xs font-medium text-stone-500">Due</th>
                  <th className="py-3 px-3 text-xs font-medium text-stone-500 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-50">
                {filteredTasks.map(task => {
                  const isAssignedToMe = task.assigneeId === currentUser?.id;
                  const isCreatedByMe = task.creatorId === currentUser?.id;

                  return (
                    <tr
                      key={task.id}
                      onClick={() => setSelectedTask(task)}
                      className="hover:bg-stone-50 cursor-pointer transition-colors group"
                    >
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="text-sm font-medium text-stone-900 group-hover:text-teal-800 transition-colors leading-snug line-clamp-1">
                          {task.title}
                        </div>
                        {task.description && (
                          <div className="text-xs text-stone-500 line-clamp-1 mt-0.5">{task.description}</div>
                        )}
                      </td>

                      <td className="py-3.5 px-3">
                        <PriorityBadge priority={task.priority} />
                      </td>

                      <td className="py-3.5 px-3">
                        <StatusPill status={task.status} overdue={task.isOverdue} />
                      </td>

                      <td className="py-3.5 px-4">
                        <UserChip user={task.assignee} label="Unassigned" />
                      </td>

                      <td className="py-3.5 px-4">
                        <UserChip user={task.creator} label="—" />
                      </td>

                      <td className="py-3.5 px-3">
                        <div className={`text-xs font-medium ${task.isOverdue ? 'text-red-600' : 'text-stone-700'}`}>
                          {task.dueDate ? formatFullDate(task.dueDate) : <span className="text-stone-400">Open</span>}
                        </div>
                        <div className="text-xs text-stone-400 mt-0.5">{formatRelativeTime(task.createdAt)}</div>
                      </td>

                      <td className="py-3.5 px-3 text-right" onClick={e => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1.5">
                          {/* Quick inline transitions */}
                          {task.status === 'ASSIGNED' && isAssignedToMe && (
                            <button
                              onClick={() => onTransitionTask(task.id, { to: 'IN_PROGRESS' })}
                              className="px-2.5 py-1 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-lg border border-amber-200"
                            >
                              Start
                            </button>
                          )}
                          {task.status === 'SUBMITTED' && isManagerOrAdmin && (
                            <button
                              onClick={() => onTransitionTask(task.id, { to: 'COMPLETED' })}
                              className="px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg border border-emerald-200"
                            >
                              Approve
                            </button>
                          )}
                          <button
                            onClick={() => setSelectedTask(task)}
                            className="px-2.5 py-1 text-xs font-semibold text-stone-500 bg-stone-100 hover:bg-stone-200 rounded-lg border border-stone-200"
                          >
                            Details →
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Task Detail Modal */}
      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          users={users}
          currentUser={currentUser}
          onClose={() => setSelectedTask(null)}
          onTransition={handleTransition}
          onUpdate={onUpdateTask}
        />
      )}

      {/* Modal: Create Task */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl border border-stone-200 max-w-lg w-full shadow-2xl">
            <div className="p-6 border-b border-stone-100">
              <div className="flex justify-between items-center">
                <h3 className="font-serif text-lg font-bold text-stone-900">Create Delegation Task</h3>
                <button onClick={() => setShowCreateModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full text-stone-400 hover:bg-stone-100">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <p className="text-xs text-stone-400 mt-1">The task enters DRAFT state; assign it to a team member to activate it.</p>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1.5">Task Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Conduct Q4 Client Audit"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2.5 text-sm text-stone-800 focus:ring-2 focus:ring-teal-600 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1.5">Description & Deliverables</label>
                <textarea
                  rows={3}
                  placeholder="Specific requirements, checklist items, or scope guidelines..."
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2.5 text-sm text-stone-800 focus:ring-2 focus:ring-teal-600 focus:border-transparent resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1.5">Priority</label>
                  <select value={priority} onChange={e => setPriority(e.target.value)} className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2.5 text-xs text-stone-800 focus:ring-2 focus:ring-teal-600">
                    <option value="LOW">Low</option>
                    <option value="MED">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1.5">Target Completion</label>
                  <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2.5 text-xs text-stone-800 focus:ring-2 focus:ring-teal-600" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1.5">Initial Assignee <span className="font-normal text-stone-400">(optional)</span></label>
                <select value={assigneeId} onChange={e => setAssigneeId(e.target.value)} className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2.5 text-xs text-stone-800 focus:ring-2 focus:ring-teal-600">
                  <option value="">Leave in DRAFT for now</option>
                  {users.map(u => (
                    <option key={u.id} value={u.id}>{u.name} · {u.role} · {u.department?.name || 'General'}</option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowCreateModal(false)} className="px-4 py-2 text-xs font-medium text-stone-500 hover:bg-stone-50 rounded-lg border border-stone-200">Cancel</button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold bg-teal-800 hover:bg-teal-900 text-white rounded-lg shadow-sm">Publish Task</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
