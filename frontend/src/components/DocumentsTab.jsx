import React, { useState } from 'react';
import { formatRelativeTime, formatFullDate, getAvatarColors, getInitials } from '../utils/humanize';

export default function DocumentsTab({
  documents,
  currentUser,
  onShareDocument,
  onDeleteDocument,
}) {
  const [showShareModal, setShowShareModal] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState(null);

  // Form states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('SOP');
  const [visibility, setVisibility] = useState('ORGANIZATION');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const filteredDocs =
    categoryFilter === 'ALL'
      ? documents
      : documents.filter((d) => d.category === categoryFilter);

  const handleShare = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    await onShareDocument({
      title,
      description,
      content,
      category,
      visibility,
    });

    setTitle('');
    setDescription('');
    setContent('');
    setCategory('SOP');
    setVisibility('ORGANIZATION');
    setShowShareModal(false);
  };

  const getCategoryBadge = (cat) => {
    const map = {
      SOP: 'bg-[#EBF3F5] text-[#1A4D4F] border-[#BED4D7]',
      POLICY: 'bg-[#FEF7EC] text-[#B45309] border-[#F8E3C3]',
      REPORT: 'bg-[#EDF7F2] text-[#15803D] border-[#C3E8D3]',
      MEETING_MINUTES: 'bg-[#F2EDFB] text-[#6D28D9] border-[#DCD0F7]',
      CHECKLIST: 'bg-[#ECE8E1] text-[#5C564E] border-[#DBD4C8]',
      GENERAL: 'bg-gray-100 text-gray-700 border-gray-300',
    };
    return map[cat] || 'bg-gray-100 text-gray-700 border-gray-300';
  };

  return (
    <div className="space-y-6">
      {/* Header & Filter Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h2 className="text-2xl font-serif font-semibold text-[#1F2421]">
            Team Shared Documents
          </h2>
          <p className="text-sm text-[#52525B] mt-1">
            Centralized SOPs, onboarding guides, policies, and operational knowledge for the group.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-xs bg-white border border-[#D5CCC0] rounded-lg px-3 py-2 text-[#1F2421] focus:ring-1 focus:ring-[#1A4D4F]"
          >
            <option value="ALL">All Categories</option>
            <option value="SOP">SOPs & Guides</option>
            <option value="POLICY">Team Policies</option>
            <option value="REPORT">Reports & Audits</option>
            <option value="MEETING_MINUTES">Meeting Notes</option>
            <option value="CHECKLIST">Checklists</option>
          </select>

          <button
            onClick={() => setShowShareModal(true)}
            className="inline-flex items-center space-x-1.5 bg-[#1A4D4F] hover:bg-[#133A3C] text-[#FAF6F0] text-sm font-medium px-4 py-2 rounded-lg transition-colors shadow-sm"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            <span>Share Document</span>
          </button>
        </div>
      </div>

      {/* Documents Grid */}
      {filteredDocs.length === 0 ? (
        <div className="bg-[#FAF6F0] rounded-xl border border-[#E7DFD5] p-12 text-center shadow-sm">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#EAE2D7] flex items-center justify-center text-[#5C564E] mb-3">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
            </svg>
          </div>
          <h3 className="font-serif text-base font-semibold text-[#1F2421]">No documents shared</h3>
          <p className="text-xs text-[#71717A] max-w-sm mx-auto mt-1">
            Share the first team SOP, policy guideline, or protocol document to make it visible to team members.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredDocs.map((doc) => {
            const uploaderColors = getAvatarColors(doc.uploader?.name);
            const isUploader = doc.uploaderId === currentUser?.id;
            const canDelete = currentUser?.role === 'Admin' || isUploader;

            return (
              <div
                key={doc.id}
                className="bg-[#FAF6F0] border border-[#E7DFD5] rounded-xl p-5 shadow-sm hover:shadow-md hover:border-[#D1C7BA] transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex justify-between items-start gap-2 mb-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold tracking-wider uppercase border ${getCategoryBadge(
                        doc.category
                      )}`}
                    >
                      {doc.category.replace('_', ' ')}
                    </span>
                    <span className="text-[10px] font-medium text-[#71717A] bg-[#EAE2D7] px-1.5 py-0.5 rounded">
                      v{doc.version || 1}
                    </span>
                  </div>

                  <h3
                    onClick={() => setSelectedDoc(doc)}
                    className="font-serif text-base font-bold text-[#1F2421] hover:text-[#1A4D4F] cursor-pointer line-clamp-2"
                  >
                    {doc.title}
                  </h3>

                  <p className="text-xs text-[#52525B] mt-1.5 line-clamp-3">
                    {doc.description || doc.content?.substring(0, 140) || 'No preview available.'}
                  </p>
                </div>

                <div className="mt-5 pt-3 border-t border-[#EAE3D7] flex items-center justify-between text-xs text-[#71717A]">
                  <div className="flex items-center space-x-2">
                    <div
                      className={`h-5 w-5 rounded-full ${uploaderColors.bg} ${uploaderColors.text} flex items-center justify-center text-[9px] font-bold`}
                    >
                      {getInitials(doc.uploader?.name)}
                    </div>
                    <span className="text-[11px] text-[#52525B] truncate max-w-[100px]">
                      {doc.uploader?.name || 'Team member'}
                    </span>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => setSelectedDoc(doc)}
                      className="text-xs font-semibold text-[#1A4D4F] hover:underline"
                    >
                      Read
                    </button>
                    {canDelete && (
                      <button
                        onClick={() => onDeleteDocument(doc.id)}
                        className="text-xs text-[#A14332] hover:text-[#7A3023] p-1"
                        title="Delete document"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: View Full Document */}
      {selectedDoc && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-[#FAF6F0] rounded-xl border border-[#E0D7C9] max-w-2xl w-full max-h-[85vh] flex flex-col p-6 shadow-2xl">
            <div className="flex justify-between items-start pb-4 border-b border-[#EAE3D7]">
              <div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold tracking-wider uppercase border ${getCategoryBadge(
                    selectedDoc.category
                  )}`}
                >
                  {selectedDoc.category.replace('_', ' ')}
                </span>
                <h3 className="font-serif text-xl font-bold text-[#1F2421] mt-2">
                  {selectedDoc.title}
                </h3>
                <div className="text-xs text-[#71717A] mt-1 flex items-center space-x-3">
                  <span>Author: {selectedDoc.uploader?.name}</span>
                  <span>•</span>
                  <span>Published {formatFullDate(selectedDoc.createdAt)}</span>
                </div>
              </div>
              <button
                onClick={() => setSelectedDoc(null)}
                className="text-[#71717A] hover:text-[#1F2421] text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto py-5 space-y-4 text-xs leading-relaxed text-[#1F2421]">
              {selectedDoc.description && (
                <div className="bg-[#F5EFEB] p-3 rounded-lg border border-[#E5DDD2] text-[#52525B] italic">
                  {selectedDoc.description}
                </div>
              )}

              <div className="whitespace-pre-wrap font-sans text-xs sm:text-sm bg-[#FFFFFF] p-4 rounded-lg border border-[#E5DDD2] shadow-inner font-mono text-[#27272A]">
                {selectedDoc.content || 'No text body included with this document reference.'}
              </div>
            </div>

            <div className="pt-4 border-t border-[#EAE3D7] flex justify-end">
              <button
                onClick={() => setSelectedDoc(null)}
                className="px-4 py-2 text-xs font-semibold bg-[#1A4D4F] hover:bg-[#133A3C] text-[#FAF6F0] rounded-lg shadow-sm"
              >
                Close Viewer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Share Document */}
      {showShareModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-[#FAF6F0] rounded-xl border border-[#E0D7C9] max-w-lg w-full p-6 shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-serif text-lg font-bold text-[#1F2421]">Share Team Document</h3>
              <button
                onClick={() => setShowShareModal(false)}
                className="text-[#71717A] hover:text-[#1F2421]"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleShare} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#3F3F46] mb-1">Document Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Incident Escalation Protocol"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-[#FFFFFF] border border-[#D1C7BA] rounded-lg p-2.5 text-xs text-[#1F2421]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[#3F3F46] mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-[#FFFFFF] border border-[#D1C7BA] rounded-lg p-2.5 text-xs text-[#1F2421]"
                  >
                    <option value="SOP">SOP / Guideline</option>
                    <option value="POLICY">Team Policy</option>
                    <option value="REPORT">Report / Audit</option>
                    <option value="MEETING_MINUTES">Meeting Notes</option>
                    <option value="CHECKLIST">Checklist</option>
                    <option value="GENERAL">General</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[#3F3F46] mb-1">Visibility Scope</label>
                  <select
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value)}
                    className="w-full bg-[#FFFFFF] border border-[#D1C7BA] rounded-lg p-2.5 text-xs text-[#1F2421]"
                  >
                    <option value="ORGANIZATION">Organization-Wide</option>
                    <option value="DEPARTMENT">My Department Only</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#3F3F46] mb-1">
                  Summary / Overview
                </label>
                <input
                  type="text"
                  placeholder="One-sentence description of purpose and context..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-[#FFFFFF] border border-[#D1C7BA] rounded-lg p-2.5 text-xs text-[#1F2421]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#3F3F46] mb-1">
                  Full Document Body / Instructions
                </label>
                <textarea
                  rows={6}
                  placeholder="Markdown or formatted guidelines, steps, checklists..."
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full bg-[#FFFFFF] border border-[#D1C7BA] rounded-lg p-2.5 text-xs text-[#1F2421] font-mono"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-[#EAE3D7]">
                <button
                  type="button"
                  onClick={() => setShowShareModal(false)}
                  className="px-3.5 py-2 text-xs font-medium text-[#71717A] hover:bg-[#EAE2D7] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#1A4D4F] hover:bg-[#133A3C] text-[#FAF6F0] rounded-lg shadow-sm"
                >
                  Publish & Share
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
