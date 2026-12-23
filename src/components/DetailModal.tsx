import {
  Bell,
  Building2,
  Calendar,
  CheckCircle2,
  Flag,
  Heart,
  KeyRound,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  Send,
  Share2,
  Sparkles,
  User,
  X,
  ZoomIn,
} from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import type { LostFoundItem } from '../types';
import {
  buildMailtoHref,
  computeMatches,
  formatReadableDate,
  formatTimeAgo,
} from '../utils/helpers';
import {
  apiAddComment,
  apiNotifyPoster,
  apiReportItem,
  apiResolveItem,
} from '../services/api';
import { ConfirmModal } from './ConfirmModal';
import { ItemImage } from './ItemImage';

interface DetailModalProps {
  item: LostFoundItem | null;
  allItems: LostFoundItem[];
  studentId: string;
  focusComment: boolean;
  likePending: boolean;
  onClose: () => void;
  onSelectItem: (item: LostFoundItem) => void;
  onLike: (item: LostFoundItem) => void;
  onShare: (item: LostFoundItem) => void;
  onZoomPhoto: (url: string, alt: string) => void;
  onMutated: () => Promise<void>;
  onToast: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

export function DetailModal({
  item,
  allItems,
  studentId,
  focusComment,
  likePending,
  onClose,
  onSelectItem,
  onLike,
  onShare,
  onZoomPhoto,
  onMutated,
  onToast,
}: DetailModalProps) {
  const [commentName, setCommentName] = useState('');
  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);

  const [activePanel, setActivePanel] = useState<'none' | 'notify' | 'resolve'>('none');

  const [notifyName, setNotifyName] = useState('');
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifyText, setNotifyText] = useState('');
  const [notifyError, setNotifyError] = useState('');
  const [notifyBusy, setNotifyBusy] = useState(false);

  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinBusy, setPinBusy] = useState(false);

  const [reportConfirmOpen, setReportConfirmOpen] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);

  const commentInputRef = useRef<HTMLInputElement>(null);
  const prevItemIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!item) {
      prevItemIdRef.current = null;
      return;
    }
    if (prevItemIdRef.current !== item.id) {
      prevItemIdRef.current = item.id;
      setActivePanel('none');
      setCommentError('');
      setNotifyError('');
      setPinError('');
      setPinInput('');
      setReportConfirmOpen(false);
    }
  }, [item]);

  useEffect(() => {
    if (item && focusComment) {
      const timer = setTimeout(() => {
        commentInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        commentInputRef.current?.focus();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [item, focusComment]);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !reportConfirmOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, reportConfirmOpen, onClose]);

  const matches = useMemo(() => {
    if (!item) return [];
    return computeMatches(item, allItems);
  }, [item, allItems]);

  if (!item) return null;

  const isFound = item.type === 'found';
  const isReturned = item.status === 'returned';
  const mailHref = buildMailtoHref(item.email, `Campus Lost & Found: ${item.title}`);

  const handleCommentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (commentBusy) return;
    setCommentError('');
    const name = commentName.trim();
    const text = commentText.trim();
    if (!name || !text) {
      setCommentError('Enter your name and comment.');
      return;
    }
    setCommentBusy(true);
    try {
      const res = await apiAddComment(studentId, item.id, name, text);
      if (!res.ok) {
        setCommentError(res.error || 'Could not post comment.');
        return;
      }
      setCommentText('');
      onToast('Comment posted.', 'success');
      await onMutated();
    } finally {
      setCommentBusy(false);
    }
  };

  const handleNotifySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (notifyBusy) return;
    setNotifyError('');
    const name = notifyName.trim();
    const email = notifyEmail.trim();
    const text = notifyText.trim();
    if (!name) {
      setNotifyError('Enter your name.');
      return;
    }
    if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email)) {
      setNotifyError('Enter a valid email address.');
      return;
    }
    if (!text) {
      setNotifyError('Write a short message for the poster.');
      return;
    }
    setNotifyBusy(true);
    try {
      const res = await apiNotifyPoster(studentId, item.id, name, email, text);
      if (!res.ok) {
        setNotifyError(res.error || 'Could not send notification.');
        return;
      }
      setNotifyText('');
      setActivePanel('none');
      onToast('Notification email sent to the poster.', 'success');
    } finally {
      setNotifyBusy(false);
    }
  };

  const handleResolveSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (pinBusy) return;
    setPinError('');
    const pin = pinInput.trim();
    if (!/^\d{4}$/.test(pin)) {
      setPinError('Enter the 4-digit PIN created when posting.');
      return;
    }
    setPinBusy(true);
    try {
      const res = await apiResolveItem(studentId, item.id, pin);
      if (!res.ok) {
        setPinError(res.error || 'Wrong PIN.');
        return;
      }
      setPinInput('');
      setActivePanel('none');
      onToast('Item marked as returned.', 'success');
      await onMutated();
    } finally {
      setPinBusy(false);
    }
  };

  const handleConfirmReport = async () => {
    if (reportBusy) return;
    setReportBusy(true);
    try {
      const res = await apiReportItem(studentId, item.id);
      setReportConfirmOpen(false);
      if (!res.ok) {
        onToast(res.error || 'Could not report post.', 'error');
        return;
      }
      onToast('Post reported for admin review.', 'success');
    } finally {
      setReportBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4 bg-ink/45 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full sm:max-w-2xl max-h-[94dvh] sm:max-h-[90vh] bg-surface rounded-t-[28px] sm:rounded-[28px] shadow-[var(--shadow-float)] flex flex-col overflow-hidden animate-scale-in">
        {/* Sticky Modal Top Bar */}
        <div className="glass-bar border-b border-line/70 px-4 sm:px-6 h-14 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${
                isFound ? 'bg-coral-50 text-coral-700' : 'bg-steel-50 text-steel-700'
              }`}
            >
              {isFound ? (
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {isFound ? 'Found item' : 'Lost item'}
            </span>
            {isReturned && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-sage-50 text-sage-700 whitespace-nowrap">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                Returned
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close item details"
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-full flex items-center justify-center text-ink-muted hover:text-ink hover:bg-canvas transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto overscroll-contain flex-1">
          {/* Photo */}
          <div className="relative bg-canvas">
            <ItemImage
              src={item.photo}
              alt={item.title}
              category={item.category}
              type={item.type}
              className="w-full aspect-[16/10] sm:aspect-[16/9]"
              imgClassName="object-cover object-center"
            />
            {item.photo && (
              <button
                type="button"
                onClick={() => onZoomPhoto(item.photo, item.title)}
                aria-label="Zoom photo"
                className="absolute bottom-3 right-3 min-h-[44px] px-3.5 rounded-xl bg-ink/70 text-white text-xs font-semibold inline-flex items-center gap-1.5 backdrop-blur-sm hover:bg-ink/85 transition-colors cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" aria-hidden="true" />
                Zoom
              </button>
            )}
          </div>

          <div className="p-5 sm:p-6 space-y-6">
            {/* Header Info */}
            <div>
              <h2
                id="detail-modal-title"
                className="text-xl sm:text-2xl font-bold text-ink leading-snug tracking-tight break-words"
              >
                {item.title}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-steel-500 shrink-0" aria-hidden="true" />
                  {item.location}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-steel-500 shrink-0" aria-hidden="true" />
                  {formatReadableDate(item.date)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{item.category}</span>
                <span aria-hidden="true">·</span>
                <span>Posted {formatTimeAgo(item.createdAt)}</span>
              </div>

              <p className="mt-4 text-[15px] leading-relaxed text-ink whitespace-pre-wrap break-words">
                {item.description}
              </p>
            </div>

            {/* Found Holding Status */}
            {isFound && (
              <div className="rounded-2xl bg-coral-50 px-4 py-3.5 flex items-start gap-3">
                <Building2 className="w-5 h-5 text-coral-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-sm leading-relaxed">
                  <p className="font-semibold text-coral-700">Where is the item now?</p>
                  {item.holding === 'submitted' ? (
                    <p className="text-ink mt-0.5">
                      Submitted at <span className="font-medium">{item.place || 'campus desk'}</span>
                      {item.department ? (
                        <>
                          {' '}
                          ({item.department})
                        </>
                      ) : null}
                    </p>
                  ) : (
                    <p className="text-ink mt-0.5">With finder</p>
                  )}
                </div>
              </div>
            )}

            {/* Poster Contact Info */}
            <div className="rounded-2xl bg-canvas p-4 space-y-2.5">
              <p className="text-xs font-semibold text-ink-muted">Posted by</p>
              <div className="space-y-2 text-sm text-ink">
                <div className="flex items-center gap-2.5 min-w-0">
                  <User className="w-4 h-4 text-steel-500 shrink-0" aria-hidden="true" />
                  <span className="font-medium break-words">{item.name}</span>
                </div>
                <div className="flex items-center gap-2.5 min-w-0">
                  <Mail className="w-4 h-4 text-steel-500 shrink-0" aria-hidden="true" />
                  <a
                    href={mailHref}
                    className="text-steel-700 hover:underline break-all"
                  >
                    {item.email}
                  </a>
                </div>
                {item.phone && (
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Phone className="w-4 h-4 text-steel-500 shrink-0" aria-hidden="true" />
                    <a
                      href={`tel:${item.phone.replace(/\D/g, '')}`}
                      className="text-steel-700 hover:underline tabular-nums"
                    >
                      {item.phone}
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
              <a
                href={mailHref}
                className="min-h-[44px] px-4 rounded-xl bg-steel-600 text-white text-sm font-semibold hover:bg-steel-700 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                Email
              </a>

              <button
                type="button"
                onClick={() => setActivePanel((p) => (p === 'notify' ? 'none' : 'notify'))}
                className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${
                  activePanel === 'notify'
                    ? 'bg-coral-600 text-white'
                    : 'bg-coral-50 text-coral-700 hover:bg-coral-100'
                }`}
              >
                <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
                Notify
              </button>

              <button
                type="button"
                onClick={() => onShare(item)}
                className="min-h-[44px] px-4 rounded-xl bg-canvas text-ink text-sm font-medium hover:bg-steel-100/70 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                Share
              </button>

              <button
                type="button"
                onClick={() => onLike(item)}
                disabled={likePending}
                aria-pressed={item.liked}
                className={`min-h-[44px] px-4 rounded-xl text-sm font-medium transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                  item.liked
                    ? 'bg-coral-50 text-coral-700'
                    : 'bg-canvas text-ink hover:bg-steel-100/70'
                }`}
              >
                <Heart
                  className={`w-4 h-4 shrink-0 ${item.liked ? 'fill-coral-600 text-coral-600' : ''}`}
                  aria-hidden="true"
                />
                <span className="tabular-nums">{item.likes}</span>
              </button>

              {!isReturned && (
                <button
                  type="button"
                  onClick={() => setActivePanel((p) => (p === 'resolve' ? 'none' : 'resolve'))}
                  className={`col-span-2 sm:col-span-1 min-h-[44px] px-4 rounded-xl text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${
                    activePanel === 'resolve'
                      ? 'bg-sage-600 text-white'
                      : 'bg-sage-50 text-sage-700 hover:bg-sage-100'
                  }`}
                >
                  <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Mark as returned
                </button>
              )}

              <button
                type="button"
                onClick={() => setReportConfirmOpen(true)}
                className="col-span-2 sm:col-span-1 min-h-[44px] px-4 rounded-xl text-sm font-medium text-ink-muted hover:text-coral-700 hover:bg-coral-50 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer sm:ml-auto"
              >
                <Flag className="w-4 h-4 shrink-0" aria-hidden="true" />
                Report post
              </button>
            </div>

            {/* Expandable Notify Form */}
            {activePanel === 'notify' && (
              <form
                onSubmit={handleNotifySubmit}
                noValidate
                className="rounded-2xl bg-coral-50/70 p-4 space-y-3 animate-fade-up"
              >
                <p className="text-sm font-semibold text-ink">
                  Send an email alert to the poster
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="notify-name" className="block text-xs font-medium text-ink-muted mb-1">
                      Your name
                    </label>
                    <input
                      id="notify-name"
                      type="text"
                      value={notifyName}
                      onChange={(e) => {
                        setNotifyName(e.target.value);
                        if (notifyError) setNotifyError('');
                      }}
                      disabled={notifyBusy}
                      placeholder="Your full name"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-line text-sm text-ink focus:border-coral-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="notify-email" className="block text-xs font-medium text-ink-muted mb-1">
                      Your email
                    </label>
                    <input
                      id="notify-email"
                      type="email"
                      value={notifyEmail}
                      onChange={(e) => {
                        setNotifyEmail(e.target.value);
                        if (notifyError) setNotifyError('');
                      }}
                      disabled={notifyBusy}
                      placeholder="you@example.com"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-line text-sm text-ink focus:border-coral-500"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="notify-text" className="block text-xs font-medium text-ink-muted mb-1">
                    Message
                  </label>
                  <textarea
                    id="notify-text"
                    rows={3}
                    maxLength={500}
                    value={notifyText}
                    onChange={(e) => {
                      setNotifyText(e.target.value);
                      if (notifyError) setNotifyError('');
                    }}
                    disabled={notifyBusy}
                    placeholder="I think this might be mine — where can we meet?"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-line text-sm text-ink focus:border-coral-500 resize-none"
                  />
                </div>
                {notifyError && (
                  <p role="alert" className="text-xs font-medium text-coral-700">
                    {notifyError}
                  </p>
                )}
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setActivePanel('none')}
                    disabled={notifyBusy}
                    className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-ink-muted hover:text-ink cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={notifyBusy}
                    className="min-h-[44px] px-5 rounded-xl bg-coral-600 text-white text-sm font-semibold hover:bg-coral-700 disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Send className="w-4 h-4" aria-hidden="true" />
                    {notifyBusy ? 'Sending...' : 'Send alert'}
                  </button>
                </div>
              </form>
            )}

            {/* Expandable Mark as Returned (PIN) Form */}
            {activePanel === 'resolve' && !isReturned && (
              <form
                onSubmit={handleResolveSubmit}
                noValidate
                className="rounded-2xl bg-sage-50/80 p-4 space-y-3 animate-fade-up"
              >
                <p className="text-sm font-semibold text-ink">Mark this item as returned</p>
                <p className="text-xs text-ink-muted">
                  Enter the 4-digit secret PIN you set when submitting this post.
                </p>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    aria-label="4-digit PIN"
                    value={pinInput}
                    onChange={(e) => {
                      const next = e.target.value.replace(/\D/g, '').slice(0, 4);
                      setPinInput(next);
                      if (pinError) setPinError('');
                    }}
                    disabled={pinBusy}
                    placeholder="4-digit PIN"
                    className="w-full sm:w-40 min-h-[44px] px-4 rounded-xl bg-white border border-line text-base font-semibold tracking-[0.25em] text-center text-ink tabular-nums focus:border-sage-600"
                  />
                  <button
                    type="submit"
                    disabled={pinBusy}
                    className="min-h-[44px] px-5 rounded-xl bg-sage-600 text-white text-sm font-semibold hover:bg-sage-700 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    {pinBusy ? 'Checking...' : 'Confirm returned'}
                  </button>
                </div>
                {pinError && (
                  <p role="alert" className="text-xs font-medium text-coral-700">
                    {pinError}
                  </p>
                )}
              </form>
            )}

            {/* Possible Matches */}
            {matches.length > 0 && (
              <section aria-labelledby="possible-matches-heading" className="pt-2 border-t border-line/70">
                <h3 id="possible-matches-heading" className="text-base font-bold text-ink mb-3">
                  Possible matches
                </h3>
                <div className="space-y-2.5">
                  {matches.map(({ item: m, sameLocation, sharedWords }) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectItem(m)}
                      className="w-full p-2.5 rounded-2xl bg-canvas hover:bg-steel-50 transition-colors flex items-center gap-3 text-left cursor-pointer"
                    >
                      <ItemImage
                        src={m.photo}
                        alt={m.title}
                        category={m.category}
                        type={m.type}
                        compact
                        className="w-16 h-16 rounded-xl shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-ink truncate">{m.title}</p>
                        <p className="text-xs text-ink-muted truncate mt-0.5">
                          {m.type === 'found' ? 'Found' : 'Lost'} · {m.location} ·{' '}
                          {formatTimeAgo(m.createdAt)}
                        </p>
                        <p className="text-xs text-steel-700 font-medium mt-0.5 truncate">
                          {sameLocation ? 'Same location' : ''}
                          {sameLocation && sharedWords.length > 0 ? ' · ' : ''}
                          {sharedWords.length > 0
                            ? `Matches: ${sharedWords.slice(0, 3).join(', ')}`
                            : ''}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Comments Section */}
            <section aria-labelledby="comments-heading" className="pt-2 border-t border-line/70">
              <div className="flex items-center gap-2 mb-3">
                <MessageCircle className="w-4 h-4 text-steel-600" aria-hidden="true" />
                <h3 id="comments-heading" className="text-base font-bold text-ink">
                  Comments <span className="text-ink-muted font-medium tabular-nums">({item.comments.length})</span>
                </h3>
              </div>

              {item.comments.length === 0 ? (
                <p className="text-sm text-ink-muted mb-4">
                  No comments yet. Share a helpful tip or ask a question below.
                </p>
              ) : (
                <ul className="space-y-3 mb-5">
                  {item.comments.map((c) => (
                    <li key={c.id} className="rounded-2xl bg-canvas px-4 py-3">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-ink truncate">{c.name}</span>
                        <span className="text-ink-muted whitespace-nowrap">
                          {formatTimeAgo(c.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-ink leading-relaxed whitespace-pre-wrap break-words">
                        {c.text}
                      </p>
                    </li>
                  ))}
                </ul>
              )}

              <form onSubmit={handleCommentSubmit} noValidate className="space-y-2.5">
                <input
                  ref={commentInputRef}
                  type="text"
                  maxLength={80}
                  aria-label="Your name"
                  placeholder="Your name"
                  value={commentName}
                  onChange={(e) => {
                    setCommentName(e.target.value);
                    if (commentError) setCommentError('');
                  }}
                  disabled={commentBusy}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-canvas border border-line text-sm text-ink focus:bg-white focus:border-steel-500"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={500}
                    aria-label="Write a comment"
                    placeholder="Add a comment..."
                    value={commentText}
                    onChange={(e) => {
                      setCommentText(e.target.value);
                      if (commentError) setCommentError('');
                    }}
                    disabled={commentBusy}
                    className="flex-1 min-w-0 min-h-[44px] px-4 rounded-xl bg-canvas border border-line text-sm text-ink focus:bg-white focus:border-steel-500"
                  />
                  <button
                    type="submit"
                    disabled={commentBusy}
                    className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-steel-600 text-white text-sm font-semibold hover:bg-steel-700 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {commentBusy ? '...' : 'Post'}
                  </button>
                </div>
                {commentError && (
                  <p role="alert" className="text-xs font-medium text-coral-700">
                    {commentError}
                  </p>
                )}
              </form>
            </section>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={reportConfirmOpen}
        title="Report this post?"
        message="This flags the post for the campus administrator to review. Continue only if it looks inaccurate, spam, or inappropriate."
        confirmLabel="Report post"
        tone="danger"
        busy={reportBusy}
        onConfirm={handleConfirmReport}
        onCancel={() => {
          if (!reportBusy) setReportConfirmOpen(false);
        }}
      />
    </div>
  );
}
