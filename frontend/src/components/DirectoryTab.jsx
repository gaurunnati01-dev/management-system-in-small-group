import React, { useState } from 'react';
import { formatRelativeTime, getAvatarColors, getInitials } from '../utils/humanize';

export default function DirectoryTab({ users, currentUser }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');

  const filteredUsers = users.filter((u) => {
    if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
    if (
      searchTerm &&
      !u.name.toLowerCase().includes(searchTerm.toLowerCase()) &&
      !u.email.toLowerCase().includes(searchTerm.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header & Search */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h2 className="text-2xl font-serif font-semibold text-[#1F2421]">Team Directory</h2>
          <p className="text-sm text-[#52525B] mt-1">
            Roster of team members, departmental affiliations, and operational roles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            placeholder="Search team member..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="text-sm bg-white border border-[#D5CCC0] rounded-lg px-3 py-1.5 text-[#1F2421] placeholder-[#A1A1AA] focus:ring-1 focus:ring-[#1A4D4F]"
          />

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="text-sm bg-white border border-[#D5CCC0] rounded-lg px-3 py-1.5 text-[#1F2421] focus:ring-1 focus:ring-[#1A4D4F]"
          >
            <option value="ALL">All Roles</option>
            <option value="Admin">Administrators</option>
            <option value="Manager">Managers</option>
            <option value="Staff">Staff</option>
          </select>
        </div>
      </div>

      {/* Directory Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
        {filteredUsers.map((user) => {
          const colors = getAvatarColors(user.name);
          const isCurrentUser = user.id === currentUser?.id;

          return (
            <div
              key={user.id}
              className={`bg-[#FAF6F0] border rounded-xl p-5 shadow-sm transition-all ${
                isCurrentUser
                  ? 'border-[#1A4D4F] ring-1 ring-[#1A4D4F]/20'
                  : 'border-[#E7DFD5] hover:border-[#D1C7BA]'
              }`}
            >
              <div className="flex items-center space-x-3">
                <div
                  className={`h-11 w-11 rounded-full ${colors.bg} ${colors.text} flex items-center justify-center font-bold text-sm shadow-inner`}
                >
                  {getInitials(user.name)}
                </div>
                <div>
                  <div className="font-semibold text-sm text-[#1F2421] flex items-center gap-1.5">
                    {user.name}
                    {isCurrentUser && (
                      <span className="text-[9px] font-bold uppercase tracking-wider text-[#1A4D4F] bg-[#E8F0EE] px-1.5 py-0.2 rounded border border-[#CCDCDA]">
                        You
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#71717A]">{user.email}</div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[#EAE3D7] flex items-center justify-between text-xs">
                <div>
                  <span className="text-[11px] text-[#71717A]">Department</span>
                  <div className="font-medium text-[#1F2421]">
                    {user.department?.name || 'General Operations'}
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[11px] text-[#71717A]">Role</span>
                  <div className="font-semibold text-[#1A4D4F]">{user.role}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
