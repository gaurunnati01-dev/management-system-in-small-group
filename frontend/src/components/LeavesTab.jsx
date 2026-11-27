import React, { useState } from 'react';
import { formatRelativeTime, formatFullDate, getAvatarColors, getInitials } from '../utils/humanize';

const LEAVE_TYPES = [
  { id: 1, code: 'VACATION', name: 'Annual Vacation', maxDays: 20, description: 'Planned personal and holiday time off' },
  { id: 2, code: 'SICK', name: 'Medical / Sick Leave', maxDays: 12, description: 'Health recovery and medical appointments' },
  { id: 3, code: 'PERSONAL', name: 'Personal Leave', maxDays: 5, description: 'Personal errands and family obligations' },
];

function StatusPill({ status }) {
  const map = {
    PENDING:   'bg-amber-50 text-amber-700 border-amber-200 ring-amber-100',
    APPROVED:  'bg-emerald-50 text-emerald-700 border-emerald-200 ring-emerald-100',
    REJECTED:  'bg-red-50 text-red-700 border-red-200 ring-red-100',
    CANCELLED: 'bg-stone-100 text-stone-500 border-stone-200 ring-stone-100',
  };
  const labels = { PENDING: 'Pending Review', APPROVED: 'Approved', REJECTED: 'Declined', CANCELLED: 'Withdrawn' };
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ring-1 ${map[status] || 'bg-gray-100 text-gray-600 border-gray-200 ring-gray-100'}`}>
      <span className={`w-1.5 h-1.5 rounded-full inline-block ${
        status === 'PENDING' ? 'bg-amber-500' : status === 'APPROVED' ? 'bg-emerald-500' : status === 'REJECTED' ? 'bg-red-500' : 'bg-stone-400'
      }`} />
      {labels[status] || status}
    </span>
  );
}

function BalanceCard({ balance }) {
  const leaveType = LEAVE_TYPES.find(l => l.id === balance.leaveTypeId) || {};
  const allocated = balance.allocatedDays ?? balance.entitledDays ?? 20;
  const used = balance.usedDays ?? 0;
  const pending = balance.pendingDays ?? 0;
  const available = Math.max(0, allocated - used - pending);
  const usedPct = allocated > 0 ? Math.round((used / allocated) * 100) : 0;
  const pendingPct = allocated > 0 ? Math.round((pending / allocated) * 100) : 0;

  return (
    <div className="bg-white rounded-xl border border-stone-200 p-5 flex flex-col gap-4 shadow-sm">
      <div className="flex justify-between items-start">
        <div>
          <div className="text-sm font-semibold text-stone-800">
            {balance.leaveType?.name || leaveType.name || 'Leave'}
          </div>
          <div className="text-xs text-stone-400 mt-0.5">Calendar Year {balance.year || new Date().getFullYear()}</div>
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold text-teal-800">{available}</div>
          <div className="text-[10px] text-stone-400 uppercase tracking-wider">days available</div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="space-y-1">
        <div className="h-2 w-full rounded-full bg-stone-100 overflow-hidden flex">
          <div
            className="h-full bg-teal-600 transition-all"
            style={{ width: `${usedPct}%` }}
            title={`${used} used`}
          />
          <div
            className="h-full bg-amber-400 transition-all"
            style={{ width: `${pendingPct}%` }}
            title={`${pending} pending`}
          />
        </div>
        <div className="flex gap-3 text-[10px] text-stone-500">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-teal-600 inline-block" /> {used} used</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-amber-400 inline-block" /> {pending} pending</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-stone-200 inline-block" /> {allocated} total</span>
        </div>
      </div>
    </div>
  );
}

export default function LeavesTab({ leaves, leaveBalances, currentUser, onSubmitLeave, onTransitionLeave }) {
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [rejectingLeave, setRejectingLeave] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [leaveTypeId, setLeaveTypeId] = useState(1);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');

  const isManagerOrAdmin = currentUser?.role === 'Manager' || currentUser?.role === 'Admin';

  const filteredLeaves = filterStatus === 'ALL' ? leaves : leaves.filter(l => l.status === filterStatus);

  const daysCount = (s, e) => {
    if (!s || !e) return 0;
    const start = new Date(s), end = new Date(e);
    return Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1);
  };

  const handleApply = async (e) => {
    e.preventDefault();
    if (!startDate || !endDate) return;
    await onSubmitLeave({ leaveTypeId: parseInt(leaveTypeId, 10), startDate, endDate, reason });
    setStartDate(''); setEndDate(''); setReason(''); setShowApplyModal(false);
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!rejectionReason.trim()) return;
    await onTransitionLeave(rejectingLeave.id, { to: 'REJECTED', rejectionReason });
    setRejectingLeave(null); setRejectionReason('');
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h2 className="text-2xl font-serif font-semibold text-stone-900 leading-tight">Leave Management</h2>
          <p className="text-sm text-stone-500 mt-1">
            Request time off, track approval status, and monitor your annual allowances.
          </p>
        </div>
        <button
          onClick={() => setShowApplyModal(true)}
          className="inline-flex items-center gap-2 bg-teal-800 hover:bg-teal-900 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors shadow-sm"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Request Time Off
        </button>
      </div>

      {/* Balance Cards */}
      {leaveBalances.length > 0 ? (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-3">Your Annual Allowances</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {leaveBalances.map((b) => <BalanceCard key={b.id} balance={b} />)}
          </div>
        </div>
      ) : (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-700">
          <strong>Standard Allowances:</strong> 20 days Annual Vacation · 12 days Medical Leave · 5 days Personal Leave.
          Balances appear here once your first request is processed.
        </div>
      )}

      {/* Requests Table */}
      <div>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-400">Leave Requests</h3>
          <div className="flex flex-wrap gap-1.5">
            {['ALL', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'].map(s => (
              <button
                key={s}
                onClick={() => setFilterStatus(s)}
                className={`px-3 py-1 text-[11px] font-semibold rounded-full border transition-colors ${
                  filterStatus === s
                    ? 'bg-teal-800 text-white border-teal-800'
                    : 'bg-white text-stone-500 border-stone-200 hover:border-stone-300'
                }`}
              >
                {s === 'ALL' ? 'All' : s.charAt(0) + s.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-stone-200 shadow-sm overflow-hidden">
          {filteredLeaves.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
              <div className="w-12 h-12 rounded-full bg-stone-100 flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-stone-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <p className="text-sm font-serif font-semibold text-stone-700">No leave records</p>
              <p className="text-xs text-stone-400 mt-1 max-w-xs">
                {filterStatus === 'ALL'
                  ? 'No leave requests have been submitted yet. Use the button above to request time off.'
                  : `No requests with status "${filterStatus.toLowerCase()}" found.`}
              </p>
            </div>
          ) : (
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50">
                  <th className="py-3 px-4 text-xs font-medium text-stone-500">Member</th>
                  <th className="py-3 px-3 text-xs font-medium text-stone-500">Leave Type</th>
                  <th className="py-3 px-3 text-xs font-medium text-stone-500">Period</th>
                  <th className="py-3 px-3 text-xs font-medium text-stone-500">Days</th>
                  <th className="py-3 px-4 text-xs font-medium text-stone-500">Reason</th>
                  <th className="py-3 px-3 text-xs font-medium text-stone-500">Status</th>
                  <th className="py-3 px-4 text-xs font-medium text-stone-500 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-50">
                {filteredLeaves.map((leave) => {
                  const userColors = getAvatarColors(leave.user?.name || leave.requester?.name);
                  const memberName = leave.user?.name || leave.requester?.name || 'Team Member';
                  const deptName = leave.user?.department?.name || leave.requester?.departmentId ? '' : 'General';
                  const isMyRequest = leave.userId === currentUser?.id || leave.requesterId === currentUser?.id;
                  const days = daysCount(leave.startDate, leave.endDate);

                  return (
                    <tr key={leave.id} className="hover:bg-stone-50 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className={`h-7 w-7 rounded-full ${userColors.bg} ${userColors.text} flex items-center justify-center text-[10px] font-bold flex-shrink-0`}>
                            {getInitials(memberName)}
                          </div>
                          <div>
                            <div className="text-xs font-semibold text-stone-800">{memberName}</div>
                            {deptName && <div className="text-[10px] text-stone-400">{deptName}</div>}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <span className="text-xs font-medium text-teal-800">
                          {leave.leaveType?.name || 'Annual Vacation'}
                        </span>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="text-xs font-medium text-stone-800">
                          {formatFullDate(leave.startDate)}
                        </div>
                        <div className="text-[10px] text-stone-400">
                          → {formatFullDate(leave.endDate)}
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="text-sm font-bold text-stone-800">{leave.daysCount ?? days}</div>
                        <div className="text-[10px] text-stone-400">{days === 1 ? 'day' : 'days'}</div>
                      </td>

                      <td className="py-3.5 px-4 max-w-[180px]">
                        {leave.rejectionReason ? (
                          <div>
                            <div className="text-[10px] text-red-500 font-semibold">Declined:</div>
                            <div className="text-xs text-stone-600 line-clamp-2">{leave.rejectionReason}</div>
                          </div>
                        ) : (
                          <span className="text-xs text-stone-500 line-clamp-2">{leave.reason || '—'}</span>
                        )}
                      </td>

                      <td className="py-3.5 px-3">
                        <StatusPill status={leave.status} />
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        {leave.status === 'PENDING' && (
                          <div className="inline-flex items-center gap-2">
                            {isManagerOrAdmin && (
                              <>
                                <button
                                  onClick={() => onTransitionLeave(leave.id, { to: 'APPROVED' })}
                                  className="px-3 py-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg border border-emerald-200 transition-colors"
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={() => { setRejectingLeave(leave); setRejectionReason(''); }}
                                  className="px-3 py-1.5 text-[11px] font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg border border-red-200 transition-colors"
                                >
                                  Decline
                                </button>
                              </>
                            )}
                            {isMyRequest && (
                              <button
                                onClick={() => onTransitionLeave(leave.id, { to: 'CANCELLED' })}
                                className="px-2.5 py-1.5 text-[11px] text-stone-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                              >
                                Withdraw
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Modal: Request Leave */}
      {showApplyModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl border border-stone-200 max-w-md w-full shadow-2xl">
            <div className="p-6 border-b border-stone-100">
              <div className="flex justify-between items-center">
                <h3 className="font-serif text-lg font-bold text-stone-900">Request Time Off</h3>
                <button onClick={() => setShowApplyModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full text-stone-400 hover:bg-stone-100">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <p className="text-xs text-stone-400 mt-1">Your manager will be notified and can approve or decline the request.</p>
            </div>

            <form onSubmit={handleApply} className="p-6 space-y-5">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-2">Leave Type</label>
                <div className="space-y-2">
                  {LEAVE_TYPES.map(lt => (
                    <label
                      key={lt.id}
                      className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                        parseInt(leaveTypeId, 10) === lt.id
                          ? 'border-teal-600 bg-teal-50'
                          : 'border-stone-200 hover:border-stone-300 bg-white'
                      }`}
                    >
                      <input
                        type="radio"
                        name="leaveType"
                        value={lt.id}
                        checked={parseInt(leaveTypeId, 10) === lt.id}
                        onChange={(e) => setLeaveTypeId(parseInt(e.target.value, 10))}
                        className="mt-0.5 accent-teal-700"
                      />
                      <div>
                        <div className="text-xs font-semibold text-stone-800">{lt.name}</div>
                        <div className="text-[10px] text-stone-400">{lt.description} · Up to {lt.maxDays} days/year</div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1.5">Start Date *</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    min={new Date().toISOString().split('T')[0]}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs text-stone-800 focus:ring-2 focus:ring-teal-600 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1.5">End Date *</label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    min={startDate || new Date().toISOString().split('T')[0]}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs text-stone-800 focus:ring-2 focus:ring-teal-600 focus:border-transparent"
                  />
                </div>
              </div>

              {startDate && endDate && (
                <div className="bg-teal-50 border border-teal-200 rounded-lg px-3 py-2 text-xs text-teal-700">
                  <strong>{daysCount(startDate, endDate)}</strong> working day(s) requested
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1.5">Context / Reason <span className="font-normal text-stone-400">(helps with coverage planning)</span></label>
                <textarea
                  rows={3}
                  placeholder="e.g. Attending a family event, medical follow-up appointment..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs text-stone-800 focus:ring-2 focus:ring-teal-600 focus:border-transparent resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowApplyModal(false)} className="px-4 py-2 text-xs font-medium text-stone-500 hover:bg-stone-50 rounded-lg border border-stone-200 transition-colors">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold bg-teal-800 hover:bg-teal-900 text-white rounded-lg shadow-sm transition-colors">
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Decline Leave — Requires a reason */}
      {rejectingLeave && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl border border-stone-200 max-w-sm w-full shadow-2xl">
            <div className="p-6 border-b border-stone-100">
              <div className="flex items-center gap-3 mb-1">
                <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center">
                  <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </div>
                <h3 className="font-serif text-base font-bold text-stone-900">Decline Request</h3>
              </div>
              <p className="text-xs text-stone-400">
                Provide a reason for declining — this will be shown to the employee so they can plan accordingly.
              </p>
            </div>

            <form onSubmit={handleReject} className="p-6 space-y-4">
              <div className="bg-stone-50 rounded-lg p-3 text-xs text-stone-600 border border-stone-200">
                <span className="font-semibold">{rejectingLeave.user?.name || rejectingLeave.requester?.name}</span>
                {' '} requested {daysCount(rejectingLeave.startDate, rejectingLeave.endDate)} day(s) off —{' '}
                {formatFullDate(rejectingLeave.startDate)} to {formatFullDate(rejectingLeave.endDate)}
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1.5">Reason for Declining *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Team capacity is at minimum during this period — please reschedule after the Q4 deadline."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs text-stone-800 focus:ring-2 focus:ring-red-500 focus:border-transparent resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-1">
                <button type="button" onClick={() => setRejectingLeave(null)} className="px-4 py-2 text-xs font-medium text-stone-500 hover:bg-stone-50 rounded-lg border border-stone-200 transition-colors">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded-lg shadow-sm transition-colors">
                  Decline & Notify
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
