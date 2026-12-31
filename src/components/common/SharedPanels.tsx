import React, { useState } from 'react';
import { Award, CheckCircle2, HelpCircle, LifeBuoy, MessageSquare, Send, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { usePlatform } from '../../contexts/PlatformContext';
import { formatDateTime } from '../../utils/helpers';
import { inputCls, labelCls, primaryBtnCls } from './UI';

export const ToastContainer: React.FC = () => {
  const { toast, dismissToast } = usePlatform();
  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.id}
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12 }}
          className={`fixed bottom-5 right-5 z-[120] flex max-w-sm items-start gap-3 rounded-2xl border px-4 py-3 text-xs shadow-2xl backdrop-blur-xl ${
            toast.type === 'success'
              ? 'border-emerald-400/60 bg-[#012918]/95 text-emerald-100'
              : toast.type === 'error'
              ? 'border-rose-400/60 bg-[#2b0f14]/95 text-rose-100'
              : 'border-[#E5C66A]/55 bg-[#011F12]/95 text-[#FFF1C7]'
          }`}
        >
          <span className="mt-0.5 flex-1 leading-relaxed">{toast.message}</span>
          <button type="button" onClick={dismissToast} aria-label="Dismiss notification" className="opacity-70 hover:opacity-100">
            <X className="h-3.5 w-3.5" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export const MessagingPanel: React.FC = () => {
  const { state, currentUser, sendMessage } = usePlatform();
  const [selectedId, setSelectedId] = useState(state.messages[0]?.id || '');
  const [draft, setDraft] = useState('');

  const threads = state.messages;
  const active = threads.find((t) => t.id === selectedId) || threads[0];

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !draft.trim()) return;
    const res = sendMessage(active.id, draft);
    if (res.ok) setDraft('');
  };

  return (
    <div className="luxury-card grid min-h-[420px] grid-cols-1 overflow-hidden rounded-2xl lg:grid-cols-12">
      <div className="border-b border-[#E5C66A]/15 p-4 lg:col-span-4 lg:border-b-0 lg:border-r">
        <p className="mb-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#E5C66A]">
          <MessageSquare className="h-3.5 w-3.5" /> Conversations
        </p>
        <div className="space-y-2">
          {threads.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedId(t.id)}
              className={`w-full rounded-xl border p-3 text-left transition-colors ${
                active?.id === t.id
                  ? 'border-[#E5C66A]/55 bg-[#02422A]/65'
                  : 'border-white/10 bg-white/[0.02] hover:border-[#E5C66A]/30'
              }`}
            >
              <p className="truncate text-xs font-semibold text-[#FFF1C7]">{t.subject}</p>
              <p className="mt-1 truncate text-[10px] text-[#FFF1C7]/55">
                {t.participants.map((p) => p.name).join(' · ')}
              </p>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col lg:col-span-8">
        {active ? (
          <>
            <div className="border-b border-[#E5C66A]/15 px-5 py-3.5">
              <h3 className="font-display text-sm font-semibold text-[#FFF1C7]">{active.subject}</h3>
              <p className="text-[10px] text-[#E5C66A]/75">Coordination messaging thread</p>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-5 max-h-[340px]">
              {active.messages.map((m) => {
                const mine = currentUser?.id === m.senderId;
                return (
                  <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                        mine
                          ? 'bg-[#E5C66A]/22 border border-[#E5C66A]/45 text-[#FFF1C7]'
                          : 'bg-[#02422A]/60 border border-white/10 text-[#FFF1C7]/88'
                      }`}
                    >
                      <p className="mb-1 text-[10px] font-semibold text-[#F5D98C]">
                        {m.senderName} <span className="uppercase opacity-65">({m.senderRole})</span>
                      </p>
                      <p>{m.text}</p>
                    </div>
                    <span className="mt-1 px-1 text-[9px] text-[#FFF1C7]/45">{formatDateTime(m.timestamp)}</span>
                  </div>
                );
              })}
            </div>
            <form onSubmit={handleSend} className="flex gap-2 border-t border-[#E5C66A]/15 p-3">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Write a coordination update..."
                className={inputCls}
              />
              <button type="submit" className={primaryBtnCls}>
                <Send className="h-3.5 w-3.5" />
                Send
              </button>
            </form>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center p-8 text-xs text-[#FFF1C7]/60">
            Select a thread to view messages.
          </div>
        )}
      </div>
    </div>
  );
};

export const SupportPanel: React.FC = () => {
  const { state, currentUser, createSupportTicket } = usePlatform();
  const [category, setCategory] = useState('Pickup Scheduling');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');

  const myTickets = state.supportTickets.filter((t) =>
    currentUser?.role === 'admin' ? true : t.userId === currentUser?.id
  );

  const faqs = [
    {
      q: 'Why is my donor / NGO / courier action locked?',
      a: 'NourishLoop requires Trust & Safety verification before publishing active donations, claiming food, or accepting delivery missions. Drafts remain available for donors.',
    },
    {
      q: 'How do pickup and drop-off OTPs work in this demo?',
      a: 'Secure 4-digit OTPs are generated per donation. Share the Pickup OTP at collection and confirm the Drop-off OTP at delivery.',
    },
    {
      q: 'Is real personal data or government ID stored?',
      a: 'No. Sensitive identity documents and credentials are masked and protected with strict role-based access controls.',
    },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) return;
    createSupportTicket(category, subject, description);
    setSubject('');
    setDescription('');
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-6">
        <div className="luxury-card rounded-2xl p-6">
          <h3 className="mb-4 flex items-center gap-2 font-display text-lg text-[#FFF1C7]">
            <HelpCircle className="h-5 w-5 text-[#E5C66A]" /> Frequently Asked Questions
          </h3>
          <div className="space-y-3">
            {faqs.map((f) => (
              <div key={f.q} className="rounded-xl border border-[#E5C66A]/15 bg-[#011F12]/60 p-4">
                <p className="text-xs font-semibold text-[#F5D98C]">{f.q}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#FFF1C7]/72">{f.a}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-4 lg:col-span-6">
        <form onSubmit={handleSubmit} className="luxury-card space-y-4 rounded-2xl p-6">
          <h3 className="flex items-center gap-2 font-display text-lg text-[#FFF1C7]">
            <LifeBuoy className="h-5 w-5 text-[#E5C66A]" /> Submit Support Ticket
          </h3>
          <div>
            <label className={labelCls}>Issue Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
              <option>Pickup Scheduling</option>
              <option>Verification & Documents</option>
              <option>Food Safety Concern</option>
              <option>Delivery Delay</option>
              <option>Technical Support</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Subject</label>
            <input required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Short summary" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Details</label>
            <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe how we can help..." className={inputCls} />
          </div>
          <button type="submit" className={primaryBtnCls}>Submit Ticket (Demo)</button>
        </form>

        <div className="luxury-card rounded-2xl p-5">
          <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#E5C66A]">Support History</p>
          <div className="space-y-2">
            {myTickets.length === 0 ? (
              <p className="text-xs text-[#FFF1C7]/55">No tickets submitted yet.</p>
            ) : (
              myTickets.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 p-3 text-xs">
                  <div>
                    <p className="font-semibold text-[#FFF1C7]">{t.subject}</p>
                    <p className="text-[10px] text-[#FFF1C7]/55">{t.id} · {t.category}</p>
                  </div>
                  <span className="rounded-full border border-[#E5C66A]/35 px-2.5 py-0.5 text-[10px] font-semibold text-[#F5D98C]">
                    {t.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const AchievementsPanel: React.FC = () => {
  const { currentUser, getAchievements } = usePlatform();
  if (!currentUser) return null;
  const badges = getAchievements(currentUser);
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {badges.map((b) => (
        <div
          key={b.id}
          className={`luxury-card rounded-2xl p-5 ${
            b.unlocked ? 'border-[#E5C66A]/55 bg-[#02422A]/55' : 'opacity-65'
          }`}
        >
          <div className="mb-3 flex items-center justify-between">
            <span className={`flex h-10 w-10 items-center justify-center rounded-full border ${b.unlocked ? 'border-[#F5D98C] bg-[#E5C66A]/20 text-[#F5D98C]' : 'border-white/20 text-[#FFF1C7]/45'}`}>
              <Award className="h-5 w-5" />
            </span>
            {b.unlocked && <CheckCircle2 className="h-4 w-4 text-emerald-300" />}
          </div>
          <h4 className="font-display text-sm font-semibold text-[#FFF1C7]">{b.title}</h4>
          <p className="mt-1 text-[11px] leading-relaxed text-[#FFF1C7]/68">{b.description}</p>
          <p className="mt-3 font-mono text-[10px] text-[#E5C66A]">{b.progressText}</p>
        </div>
      ))}
    </div>
  );
};
