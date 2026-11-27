import React from 'react';
import { getAvatarColors, getInitials } from '../utils/humanize';

export default function Navbar({
  currentUser,
  activeTab,
  setActiveTab,
  onLogout,
  onRefresh,
}) {
  const avatarColors = getAvatarColors(currentUser?.name);
  const initials = getInitials(currentUser?.name);

  const tabs = [
    { id: 'tasks', label: 'Tasks & Delegation', countKey: 'tasks' },
    { id: 'leaves', label: 'Leaves & Permits', countKey: 'leaves' },
    { id: 'issues', label: 'Issues & Blockers', countKey: 'issues' },
    { id: 'documents', label: 'Shared Documents', countKey: 'documents' },
    { id: 'directory', label: 'Team Directory', countKey: 'users' },
  ];

  return (
    <header className="bg-[#FAF6F0] border-b border-[#E7DFD5] sticky top-0 z-30 shadow-sm backdrop-blur-md bg-opacity-95">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          {/* Brand Logo & Name */}
          <div className="flex items-center space-x-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-[#1A4D4F] to-[#2D7374] flex items-center justify-center text-[#FAF6F0] font-serif text-xl font-bold shadow-sm">
              प्र
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-serif text-xl font-bold text-[#1F2421] tracking-tight">
                  Pravāha
                </span>
                <span className="text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-full bg-[#E8F0EE] text-[#1A4D4F] border border-[#CCDCDA]">
                  Operational Core
                </span>
              </div>
              <p className="text-xs text-[#52525B] hidden sm:block">
                Streamlined small-group operations & governance
              </p>
            </div>
          </div>

          {/* User Profile & Actions */}
          <div className="flex items-center space-x-4">
            <button
              onClick={onRefresh}
              title="Refresh live system state"
              className="p-2 text-[#52525B] hover:text-[#1A4D4F] hover:bg-[#F3EDE2] rounded-lg transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>

            <div className="flex items-center space-x-3 pl-2 border-l border-[#E7DFD5]">
              <div
                className={`h-9 w-9 rounded-full ${avatarColors.bg} ${avatarColors.text} flex items-center justify-center text-xs font-bold shadow-inner`}
              >
                {initials}
              </div>
              <div className="hidden md:block text-left">
                <div className="text-xs font-semibold text-[#1F2421] flex items-center gap-1.5">
                  {currentUser?.name}
                  <span className="text-[10px] font-medium text-[#1A4D4F] bg-[#E8F0EE] px-1.5 py-0.2 rounded border border-[#CCDCDA]">
                    {currentUser?.role}
                  </span>
                </div>
                <div className="text-[11px] text-[#71717A]">{currentUser?.email}</div>
              </div>

              <button
                onClick={onLogout}
                className="text-xs font-medium text-[#A14332] hover:text-[#7A3023] hover:bg-[#FBEAE7] px-2.5 py-1.5 rounded-md transition-colors"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex space-x-1 sm:space-x-6 border-t border-[#EAE3D9] pt-1 overflow-x-auto">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-3 px-3 text-xs sm:text-sm font-medium border-b-2 whitespace-nowrap transition-all duration-150 flex items-center space-x-2 ${
                  isActive
                    ? 'border-[#1A4D4F] text-[#1A4D4F] font-semibold'
                    : 'border-transparent text-[#52525B] hover:text-[#1F2421] hover:border-[#D1C7BA]'
                }`}
              >
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
