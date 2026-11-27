import React, { useState } from 'react';
import { formatRelativeTime, getAvatarColors, getInitials } from '../utils/humanize';

function SeverityBadge({ severity }) {
  const map = {
    LOW:      'text-stone-500 bg-stone-50 border-stone-200',
    MED:      'text-amber-700 bg-amber-50 border-amber-200',
    HIGH:     'text-orange-700 bg-orange-50 border-orange-200 font-bold',
    CRITICAL: 'text-red-700 bg-red-50 border-red-300 font-bold',
  };
  return (
    <span className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wide border inline-block ${map[severity] || ''}`}>
      {severity}
    </span>
  );
}

function StatusPill({ status }) {
  const map = {
    OPEN:      'bg-red-50 text-red-700 border-red-200',
    IN_REVIEW: 'bg-amber-50 text-amber-700 border-amber-200',
    RESOLVED:  'bg-emerald-50 text-emerald-700 border-emerald-200',
    ASSIGNED:  'bg-sky-50 text-sky-700 border-sky-200',
    CLOSED:    'bg-stone-100 text-stone-500 border-stone-200',
    ESCALATED: 'bg-purple-50 text-purple-700 border-purple-200',
  };
  const labels = { OPEN: 'Open', IN_REVIEW: 'In Triage', RESOLVED: 'Resolved', ASSIGNED: 'Assigned', CLOSED: 'Closed', ESCALATED: 'Escalated' };
  return (
    <span className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border inline-block ${map[status] || 'bg-gray-100 text-gray-600 border-gray-200'}`}>
      {labels[status] || status}
    </span>
  );
}

export default function IssuesTab({ issues, tasks, currentUser, onCreateIssue, onTransitionIssue }) {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState('OPERATIONAL');
  const [severity, setSeverity] = useState('MED');
  const [linkedTaskId, setLinkedTaskId] = useState('');
  const [description, setDescription] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');

  const isManagerOrAdmin = currentUser?.role === 'Manager' || currentUser?.role === 'Admin';

  const filteredIssues = filterStatus === 'ALL' ? issues : issues.filter(i => i.status === filterStatus);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onCreateIssue({ title, description, type, severity, linkedTaskId: linkedTaskId ? parseInt(linkedTaskId, 10) : null });
    setTitle(''); setDescription(''); setType('OPERATIONAL'); setSeverity('MED'); setLinkedTaskId('');
    setShowCreateModal(false);
  };

  const openCount = issues.filter(i => i.status === 'OPEN').length;
  const criticalCount = issues.filter(i => i.severity === 'CRITICAL' && i.status !== 'RESOLVED' && i.status !== 'CLOSED').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h2 className="text-2xl font-serif font-semibold text-stone-900">Issues & Blockers</h2>
          <p className="text-sm text-stone-500 mt-1">Surface operational friction before it compounds into failure.</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 bg-red-700 hover:bg-red-800 text-white text-sm font-medium px-4 py-2 rounded-lg shadow-sm transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          Report Blocker
        </button>
      </div>

      {/* Alert banners */}
      {criticalCount > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3 text-sm text-red-700">
          <svg className="w-5 h-5 text-red-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span>
            <strong>{criticalCount} critical blocker{criticalCount > 1 ? 's' : ''}</strong> require immediate attention.
          </span>
        </div>
      )}

      {/* Status filter tabs */}
      <div className="flex flex-wrap gap-2 items-center">
        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mr-1">Filter:</span>
        {['ALL', 'OPEN', 'IN_REVIEW', 'RESOLVED', 'CLOSED'].map(s => (
          <button
            key={s}
            onClick={() => setFilterStatus(s)}
            className={`px-3 py-1 text-[11px] font-semibold rounded-full border transition-colors ${
              filterStatus === s ? 'bg-teal-800 text-white border-teal-800' : 'bg-white text-stone-500 border-stone-200 hover:border-stone-300'
            }`}
          >
            {s === 'ALL' ? 'All' : s === 'IN_REVIEW' ? 'In Triage' : s.charAt(0) + s.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {/* Issues Table */}
      <div className="bg-white rounded-xl border border-stone-200 shadow-sm overflow-hidden">
        {filteredIssues.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center px-4">
            <div className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center mb-4">
              <svg className="w-6 h-6 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <p className="text-sm font-serif font-semibold text-stone-700">
              {filterStatus === 'ALL' ? 'No active blockers' : `No ${filterStatus.toLowerCase().replace('_', ' ')} issues`}
            </p>
            <p className="text-xs text-stone-400 mt-1 max-w-xs">
              {filterStatus === 'ALL' ? 'Operations are running clear. Keep the team informed by logging any blockers early.' : 'No issues match this filter.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50">
                  <th className="py-3 px-4 text-xs font-medium text-stone-500">Blocker</th>
                  <th className="py-3 px-3 text-xs font-medium text-stone-500">Type</th>
                  <th className="py-3 px-3 text-xs font-medium text-stone-500">Severity</th>
                  <th className="py-3 px-4 text-xs font-medium text-stone-500">Linked Task</th>
                  <th className="py-3 px-4 text-xs font-medium text-stone-500">Reported By</th>
                  <th className="py-3 px-3 text-xs font-medium text-stone-500">Status</th>
                  <th className="py-3 px-4 text-xs font-medium text-stone-500 text-right">Resolution</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-50">
                {filteredIssues.map(issue => {
                  const reporterColors = getAvatarColors(issue.reporter?.name || issue.creator?.name);
                  const reporterName = issue.reporter?.name || issue.creator?.name || 'Team member';
                  const isCreator = issue.reporterId === currentUser?.id || issue.creatorId === currentUser?.id;

                  return (
                    <tr key={issue.id} className="hover:bg-stone-50 transition-colors">
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="text-sm font-semibold text-stone-900 leading-snug line-clamp-1">{issue.title}</div>
                        {issue.description && (
                          <div className="text-[11px] text-stone-400 line-clamp-1 mt-0.5">{issue.description}</div>
                        )}
                        <div className="text-[10px] text-stone-400 mt-1">{formatRelativeTime(issue.createdAt)}</div>
                      </td>

                      <td className="py-3.5 px-3">
                        <span className="text-[10px] font-mono uppercase text-stone-500 tracking-wide">{(issue.type || 'OPERATIONAL').replace('_', ' ')}</span>
                      </td>

                      <td className="py-3.5 px-3">
                        <SeverityBadge severity={issue.severity} />
                      </td>

                      <td className="py-3.5 px-4">
                        {issue.linkedTask ? (
                          <div>
                            <div className="text-xs font-medium text-teal-700 hover:underline cursor-default">
                              #{issue.linkedTask.id}
                            </div>
                            <div className="text-[10px] text-stone-400 line-clamp-1">{issue.linkedTask.title}</div>
                          </div>
                        ) : (
                          <span className="text-xs text-stone-400 italic">None</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <div className={`h-6 w-6 rounded-full ${reporterColors.bg} ${reporterColors.text} flex items-center justify-center text-[10px] font-bold flex-shrink-0`}>
                            {getInitials(reporterName)}
                          </div>
                          <span className="text-xs text-stone-700">{reporterName}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <StatusPill status={issue.status} />
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {/* OPEN: anyone can triage (move to IN_REVIEW), managers can assign */}
                          {issue.status === 'OPEN' && (isCreator || isManagerOrAdmin) && (
                            <button
                              onClick={() => onTransitionIssue(issue.id, { to: 'IN_REVIEW' })}
                              className="px-2.5 py-1.5 text-[11px] font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-lg border border-amber-200 transition-colors"
                            >
                              Triage
                            </button>
                          )}

                          {/* IN_REVIEW: managers can resolve */}
                          {issue.status === 'IN_REVIEW' && isManagerOrAdmin && (
                            <button
                              onClick={() => onTransitionIssue(issue.id, { to: 'RESOLVED' })}
                              className="px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg border border-emerald-200 transition-colors"
                            >
                              Mark Resolved
                            </button>
                          )}

                          {/* RESOLVED: manager can close */}
                          {issue.status === 'RESOLVED' && isManagerOrAdmin && (
                            <button
                              onClick={() => onTransitionIssue(issue.id, { to: 'CLOSED' })}
                              className="px-2.5 py-1.5 text-[11px] font-semibold text-stone-500 bg-stone-100 hover:bg-stone-200 rounded-lg border border-stone-200 transition-colors"
                            >
                              Close
                            </button>
                          )}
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

      {/* Modal: Report Blocker */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl border border-stone-200 max-w-md w-full shadow-2xl">
            <div className="p-6 border-b border-stone-100">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center">
                    <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  </div>
                  <h3 className="font-serif text-lg font-bold text-stone-900">Report Blocker</h3>
                </div>
                <button onClick={() => setShowCreateModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full text-stone-400 hover:bg-stone-100">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <p className="text-xs text-stone-400 mt-2 ml-11">Surface this early so the team can coordinate a resolution.</p>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1.5">Issue Summary *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. API rate-limit hit in production — notifications delayed"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2.5 text-sm text-stone-800 focus:ring-2 focus:ring-teal-600 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1.5">Additional Context</label>
                <textarea
                  rows={2}
                  placeholder="When did it start? What are the symptoms? Any workarounds tried?"
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2.5 text-xs text-stone-800 focus:ring-2 focus:ring-teal-600 focus:border-transparent resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1.5">Category</label>
                  <select value={type} onChange={e => setType(e.target.value)} className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2.5 text-xs text-stone-800 focus:ring-2 focus:ring-teal-600">
                    <option value="OPERATIONAL">Operational</option>
                    <option value="TECHNICAL">Technical</option>
                    <option value="PROCESS">Process / Policy</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1.5">Severity</label>
                  <select value={severity} onChange={e => setSeverity(e.target.value)} className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2.5 text-xs text-stone-800 focus:ring-2 focus:ring-teal-600">
                    <option value="LOW">Low — Minor friction</option>
                    <option value="MED">Medium — Work affected</option>
                    <option value="HIGH">High — Team blocked</option>
                    <option value="CRITICAL">Critical — Production down</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1.5">Linked Task <span className="font-normal text-stone-400">(optional)</span></label>
                <select value={linkedTaskId} onChange={e => setLinkedTaskId(e.target.value)} className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2.5 text-xs text-stone-800 focus:ring-2 focus:ring-teal-600">
                  <option value="">None — standalone issue</option>
                  {tasks.map(t => <option key={t.id} value={t.id}>#{t.id} — {t.title}</option>)}
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowCreateModal(false)} className="px-4 py-2 text-xs font-medium text-stone-500 hover:bg-stone-50 rounded-lg border border-stone-200">Cancel</button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold bg-red-700 hover:bg-red-800 text-white rounded-lg shadow-sm transition-colors">Submit Blocker</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
