import React, { useState } from 'react';
import { getAvatarColors, getInitials } from '../utils/humanize';

export default function Sidebar({
  currentUser,
  activeTab,
  setActiveTab,
  counts = {},
  onLogout,
  onRefresh,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const avatarColors = getAvatarColors(currentUser?.name);
  const initials = getInitials(currentUser?.name);

  const navItems = [
    {
      id: 'tasks',
      label: 'Tasks & Delegation',
      count: counts.tasks,
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
        </svg>
      ),
    },
    {
      id: 'leaves',
      label: 'Leaves & Permits',
      count: counts.leaves,
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      ),
    },
    {
      id: 'issues',
      label: 'Issues & Blockers',
      count: counts.issues,
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
      ),
    },
    {
      id: 'documents',
      label: 'Shared Documents',
      count: counts.documents,
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
        </svg>
      ),
    },
    {
      id: 'directory',
      label: 'Team Directory',
      count: counts.users,
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
    },
  ];

  const handleSelect = (id) => {
    setActiveTab(id);
    setMobileOpen(false);
  };

  const sidebarBody = (
    <div className="flex flex-col h-full bg-[#F5EFE6] border-r border-[#E2D9CC] w-60 select-none">
      {/* Brand Header */}
      <div className="px-5 py-5 border-b border-[#E5DDD0] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-[#1A4D4F] flex items-center justify-center text-[#FAF6F0] font-serif text-lg font-semibold shadow-sm">
            प्र
          </div>
          <div>
            <div className="font-serif text-lg font-semibold text-[#1F2421] leading-none">
              Pravāha
            </div>
            <div className="text-xs text-[#6B665E] mt-1">Group Operations</div>
          </div>
        </div>
        <button
          onClick={onRefresh}
          title="Refresh data"
          className="p-1.5 text-[#6B665E] hover:text-[#1A4D4F] hover:bg-[#EAE2D6] rounded-lg transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleSelect(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm transition-colors ${
                isActive
                  ? 'bg-[#1A4D4F] text-[#FAF6F0] font-medium shadow-sm'
                  : 'text-[#44403C] hover:bg-[#EAE2D6] hover:text-[#1F2421] font-normal'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                {item.icon}
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.count === 'number' && (
                <span
                  className={`text-xs px-1.5 py-0.5 rounded-md ${
                    isActive
                      ? 'bg-white/15 text-[#FAF6F0]'
                      : 'bg-[#E7DFD3] text-[#57534E]'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* User Profile Footer */}
      <div className="p-3.5 border-t border-[#E5DDD0] bg-[#EFE8DC]">
        <div className="flex items-center gap-2.5 mb-3">
          <div
            className={`h-9 w-9 rounded-full ${avatarColors.bg} ${avatarColors.text} flex items-center justify-center text-xs font-semibold shrink-0`}
          >
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-[#1F2421] truncate">
              {currentUser?.name}
            </div>
            <div className="text-xs text-[#6B665E] truncate">
              {currentUser?.role}
            </div>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-1.5 text-xs font-medium text-[#A14332] hover:text-[#7A3023] bg-[#FAF6F0] hover:bg-[#FBEAE7] border border-[#E2D9CC] py-1.5 rounded-lg transition-colors"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Top Bar */}
      <div className="lg:hidden flex items-center justify-between px-4 py-3 bg-[#F5EFE6] border-b border-[#E2D9CC] sticky top-0 z-30">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-[#1A4D4F] flex items-center justify-center text-[#FAF6F0] font-serif text-base font-semibold">
            प्र
          </div>
          <span className="font-serif text-lg font-semibold text-[#1F2421]">Pravāha</span>
        </div>
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-2 rounded-lg text-[#44403C] hover:bg-[#EAE2D6]"
          aria-label="Toggle menu"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={mobileOpen ? 'M6 18L18 6M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'} />
          </svg>
        </button>
      </div>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <div className="relative z-50 h-full">{sidebarBody}</div>
        </div>
      )}

      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">
        {sidebarBody}
      </aside>
    </>
  );
}
