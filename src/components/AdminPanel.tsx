import {
  Check,
  Copy,
  Download,
  Flag,
  LogOut,
  MessageCircle,
  RefreshCw,
  Search,
  Trash2,
  WifiOff,
  X,
  ZoomIn,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ItemStatus, LostFoundItem } from '../types';
import {
  copyToClipboard,
  exportItemsToCsv,
  formatReadableDate,
  formatTimeAgo,
} from '../utils/helpers';
import {
  apiAdminDelete,
  apiAdminDeleteComment,
  apiAdminStatus,
} from '../services/api';
import { ConfirmModal } from './ConfirmModal';
import { ItemImage } from './ItemImage';
import { Wordmark } from './Wordmark';

type AdminStatFilter = 'all' | 'reported' | 'open' | 'returned' | 'hidden' | 'comments';
type AdminSort = 'reported' | 'newest' | 'oldest' | 'likes';

interface AdminPanelProps {
  adminKey: string;
  items: LostFoundItem[];
  loading: boolean;
  error: string;
  offline: boolean;
  onRefresh: () => Promise<void>;
  onLogout: () => void;
  onZoomPhoto: (url: string, alt: string) => void;
  onToast: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

type PendingDelete =
  | { kind: 'item'; id: string; title: string }
  | { kind: 'comment'; id: string; author: string; text: string }
  | null;

export function AdminPanel({
  adminKey,
  items,
  loading,
  error,
  offline,
  onRefresh,
  onLogout,
  onZoomPhoto,
  onToast,
}: AdminPanelProps) {
  const [statFilter, setStatFilter] = useState<AdminStatFilter>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [sortBy, setSortBy] = useState<AdminSort>('reported');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [busyStatusIds, setBusyStatusIds] = useState<Set<string>>(new Set());
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const stats = useMemo(() => {
    let reported = 0;
    let open = 0;
    let returned = 0;
    let hidden = 0;
    let comments = 0;

    for (const item of items) {
      if ((item.flags ?? 0) > 0) reported += 1;
      if (item.status === 'open') open += 1;
      else if (item.status === 'returned') returned += 1;
      else if (item.status === 'hidden') hidden += 1;
      comments += item.comments.length;
    }

    return {
      total: items.length,
      reported,
      open,
      returned,
      hidden,
      comments,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = items.filter((item) => {
      if (statFilter === 'reported' && (item.flags ?? 0) <= 0) return false;
      if (statFilter === 'open' && item.status !== 'open') return false;
      if (statFilter === 'returned' && item.status !== 'returned') return false;
      if (statFilter === 'hidden' && item.status !== 'hidden') return false;
      if (statFilter === 'comments' && item.comments.length === 0) return false;
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;

      if (q) {
        const commentBlob = item.comments
          .map((c) => `${c.name} ${c.text} ${c.studentId ?? ''}`)
          .join(' ');
        const hay = `${item.title} ${item.description} ${item.location} ${item.category} ${item.name} ${item.email} ${item.phone} ${item.studentId ?? ''} ${commentBlob}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      const aTime = new Date(a.createdAt).getTime() || 0;
      const bTime = new Date(b.createdAt).getTime() || 0;
      const aFlags = a.flags ?? 0;
      const bFlags = b.flags ?? 0;

      if (sortBy === 'reported') {
        if (bFlags !== aFlags) return bFlags - aFlags;
        return bTime - aTime;
      }
      if (sortBy === 'oldest') return aTime - bTime;
      if (sortBy === 'likes') {
        if (b.likes !== a.likes) return b.likes - a.likes;
        return bTime - aTime;
      }
      return bTime - aTime;
    });
  }, [items, statFilter, typeFilter, sortBy, searchQuery]);

  const allCommentsList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const rows = items.flatMap((item) =>
      item.comments.map((comment) => ({
        comment,
        item,
      })),
    );
    return rows
      .filter(({ comment, item }) => {
        if (typeFilter !== 'all' && item.type !== typeFilter) return false;
        if (!q) return true;
        const hay = `${comment.name} ${comment.text} ${comment.studentId ?? ''} ${item.title} ${item.studentId ?? ''}`.toLowerCase();
        return hay.includes(q);
      })
      .sort(
        (a, b) =>
          (new Date(b.comment.createdAt).getTime() || 0) -
          (new Date(a.comment.createdAt).getTime() || 0),
      );
  }, [items, searchQuery, typeFilter]);

  const handleCopyId = async (value: string, uniqueKey: string) => {
    if (!value) return;
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopiedKey(uniqueKey);
      onToast(`Copied ${value}`, 'success');
      setTimeout(() => {
        setCopiedKey((prev) => (prev === uniqueKey ? '' : prev));
      }, 1800);
    } else {
      onToast('Could not copy student ID.', 'error');
    }
  };

  const handleStatusChange = async (itemId: string, nextStatus: ItemStatus) => {
    if (busyStatusIds.has(itemId)) return;
    setBusyStatusIds((prev) => new Set(prev).add(itemId));
    try {
      const res = await apiAdminStatus(adminKey, itemId, nextStatus);
      if (!res.ok) {
        onToast(res.error || 'Could not update status.', 'error');
        return;
      }
      onToast(`Status updated to ${nextStatus}.`, 'success');
      await onRefresh();
    } finally {
      setBusyStatusIds((prev) => {
        const next = new Set(prev);
        next.delete(itemId);
        return next;
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || deleteBusy) return;
    setDeleteBusy(true);
    try {
      if (pendingDelete.kind === 'item') {
        const res = await apiAdminDelete(adminKey, pendingDelete.id);
        if (!res.ok) {
          onToast(res.error || 'Could not delete post.', 'error');
          return;
        }
        onToast('Post deleted.', 'success');
      } else {
        const res = await apiAdminDeleteComment(adminKey, pendingDelete.id);
        if (!res.ok) {
          onToast(res.error || 'Could not delete comment.', 'error');
          return;
        }
        onToast('Comment deleted.', 'success');
      }
      setPendingDelete(null);
      await onRefresh();
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleExportCsv = () => {
    const source = statFilter === 'comments' ? items : filteredItems;
    if (source.length === 0) {
      onToast('No matching items to export.', 'info');
      return;
    }
    exportItemsToCsv(source);
    onToast(`Exported ${source.length} item${source.length === 1 ? '' : 's'} to CSV.`, 'success');
  };

  const statCards: Array<{
    key: AdminStatFilter;
    label: string;
    value: number;
    tone: string;
    activeTone: string;
  }> = [
    {
      key: 'all',
      label: 'Total',
      value: stats.total,
      tone: 'bg-surface text-ink',
      activeTone: 'bg-steel-600 text-white',
    },
    {
      key: 'reported',
      label: 'Reported',
      value: stats.reported,
      tone: stats.reported > 0 ? 'bg-coral-50 text-coral-700' : 'bg-surface text-ink',
      activeTone: 'bg-coral-600 text-white',
    },
    {
      key: 'open',
      label: 'Open',
      value: stats.open,
      tone: 'bg-surface text-steel-700',
      activeTone: 'bg-steel-600 text-white',
    },
    {
      key: 'returned',
      label: 'Returned',
      value: stats.returned,
      tone: 'bg-surface text-sage-700',
      activeTone: 'bg-sage-600 text-white',
    },
    {
      key: 'hidden',
      label: 'Hidden',
      value: stats.hidden,
      tone: 'bg-surface text-ink-muted',
      activeTone: 'bg-steel-800 text-white',
    },
    {
      key: 'comments',
      label: 'Comments',
      value: stats.comments,
      tone: 'bg-surface text-ink',
      activeTone: 'bg-steel-600 text-white',
    },
  ];

  return (
    <div className="min-h-screen bg-canvas pb-12">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-40 glass-bar border-b border-line/80">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Wordmark size="sm" />
            <span className="h-6 w-px bg-line shrink-0" aria-hidden="true" />
            <span className="text-sm font-semibold text-steel-700 truncate">Admin Panel</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[44px] px-3 sm:px-4 rounded-xl bg-steel-50 text-steel-700 text-sm font-semibold hover:bg-steel-100 inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>

            <button
              type="button"
              onClick={() => void onRefresh()}
              disabled={loading || offline}
              aria-label="Refresh admin data"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-canvas text-ink-muted hover:text-ink hover:bg-steel-50 flex items-center justify-center transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="min-h-[44px] px-3 sm:px-4 rounded-xl bg-coral-50 text-coral-700 text-sm font-semibold hover:bg-coral-100 inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-5">
        {offline && (
          <div
            role="status"
            className="px-4 py-3 rounded-2xl bg-coral-50 text-coral-700 text-sm font-medium flex items-center gap-2.5"
          >
            <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>You are offline. Changes cannot be saved until you reconnect.</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="px-4 py-3 rounded-2xl bg-coral-50 text-coral-700 text-sm font-medium flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void onRefresh()}
              className="min-h-[44px] px-4 rounded-xl bg-white text-coral-700 font-semibold hover:bg-coral-100/50 cursor-pointer self-start sm:self-auto"
            >
              Retry
            </button>
          </div>
        )}

        {/* Clickable Stat Cards */}
        <section aria-label="Moderation summary" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {statCards.map((card) => {
            const active = statFilter === card.key;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => setStatFilter(card.key)}
                aria-pressed={active}
                className={`min-h-[84px] p-4 rounded-[22px] text-left shadow-[var(--shadow-soft)] transition-all cursor-pointer flex flex-col justify-between ${
                  active ? `${card.activeTone} shadow-[var(--shadow-card)]` : `${card.tone} hover:-translate-y-0.5`
                }`}
              >
                <span className={`text-xs font-semibold ${active ? 'opacity-90' : 'opacity-75'}`}>
                  {card.label}
                </span>
                <span className="text-2xl sm:text-[28px] font-bold tracking-tight tabular-nums leading-none mt-2">
                  {card.value}
                </span>
              </button>
            );
          })}
        </section>

        {/* Search, Type, and Sort Controls */}
        <section className="bg-surface rounded-[24px] p-3 sm:p-4 shadow-[var(--shadow-soft)] flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, poster, email, phone, student ID, or comments..."
              aria-label="Search posts and comments"
              className="w-full min-h-[44px] pl-10 pr-10 rounded-xl bg-canvas border border-line text-sm text-ink focus:bg-white focus:border-steel-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center p-1 bg-canvas rounded-xl shrink-0">
              {(['all', 'lost', 'found'] as const).map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setTypeFilter(val)}
                  aria-pressed={typeFilter === val}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap ${
                    typeFilter === val ? 'bg-white text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>

            {statFilter !== 'comments' && (
              <select
                aria-label="Sort posts"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as AdminSort)}
                className="min-h-[44px] px-3 rounded-xl bg-canvas border border-line text-xs font-semibold text-ink cursor-pointer"
              >
                <option value="reported">Sort: Reported first</option>
                <option value="newest">Sort: Newest</option>
                <option value="oldest">Sort: Oldest</option>
                <option value="likes">Sort: Most liked</option>
              </select>
            )}
          </div>
        </section>

        {/* Comments Moderation View when Comments card is active */}
        {statFilter === 'comments' ? (
          <section className="space-y-3" aria-label="Comments moderation">
            <h2 className="text-base font-bold text-ink">
              All comments <span className="text-ink-muted font-medium tabular-nums">({allCommentsList.length})</span>
            </h2>

            {allCommentsList.length === 0 ? (
              <div className="bg-surface rounded-[24px] p-8 text-center shadow-[var(--shadow-soft)] text-sm text-ink-muted">
                No comments match your current search.
              </div>
            ) : (
              <div className="space-y-3">
                {allCommentsList.map(({ comment, item }) => {
                  const sid = comment.studentId || 'Unknown';
                  const copyKey = `comment-${comment.id}`;
                  return (
                    <article
                      key={comment.id}
                      className="bg-surface rounded-[22px] p-4 shadow-[var(--shadow-soft)] flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                          <span className="font-semibold text-ink">{comment.name}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatTimeAgo(comment.createdAt)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">
                            On: <span className="font-medium text-steel-700">{item.title}</span>
                          </span>
                        </div>
                        <p className="text-sm text-ink whitespace-pre-wrap break-words leading-relaxed">
                          {comment.text}
                        </p>
                        <div className="pt-1 flex items-center gap-2">
                          <span className="font-mono text-xs bg-steel-50 text-steel-800 px-2.5 py-1 rounded-lg">
                            {sid}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyId(sid, copyKey)}
                            aria-label={`Copy student ID ${sid}`}
                            className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-steel-700 hover:bg-steel-50 inline-flex items-center gap-1 cursor-pointer"
                          >
                            {copiedKey === copyKey ? (
                              <>
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setPendingDelete({
                            kind: 'comment',
                            id: comment.id,
                            author: comment.name,
                            text: comment.text,
                          })
                        }
                        className="self-start min-h-[44px] px-3.5 rounded-xl bg-coral-50 text-coral-700 text-xs font-semibold hover:bg-coral-100 inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                        Delete
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          /* Posts Moderation List */
          <section className="space-y-4" aria-label="Posts moderation">
            <h2 className="text-base font-bold text-ink">
              {statFilter === 'all'
                ? 'All posts'
                : statFilter === 'reported'
                  ? 'Reported posts'
                  : `${statFilter.charAt(0).toUpperCase()}${statFilter.slice(1)} posts`}
              <span className="ml-2 text-ink-muted font-medium tabular-nums">
                ({filteredItems.length})
              </span>
            </h2>

            {filteredItems.length === 0 ? (
              <div className="bg-surface rounded-[24px] p-10 text-center shadow-[var(--shadow-soft)] text-sm text-ink-muted">
                No posts match the current filters.
              </div>
            ) : (
              filteredItems.map((item) => {
                const flags = item.flags ?? 0;
                const sid = item.studentId || 'Unknown';
                const itemCopyKey = `item-${item.id}`;
                const statusBusy = busyStatusIds.has(item.id);

                return (
                  <article
                    key={item.id}
                    className={`bg-surface rounded-[24px] p-4 sm:p-5 shadow-[var(--shadow-card)] space-y-4 ${
                      flags > 0 ? 'ring-2 ring-coral-200' : ''
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row gap-4">
                      {/* Thumbnail with Zoom */}
                      <button
                        type="button"
                        onClick={() => {
                          if (item.photo) onZoomPhoto(item.photo, item.title);
                        }}
                        disabled={!item.photo}
                        aria-label={item.photo ? `Zoom photo of ${item.title}` : 'No photo available'}
                        className={`relative w-full sm:w-36 h-44 sm:h-32 rounded-2xl overflow-hidden shrink-0 text-left ${
                          item.photo ? 'cursor-pointer group' : 'cursor-default'
                        }`}
                      >
                        <ItemImage
                          src={item.photo}
                          alt={item.title}
                          category={item.category}
                          type={item.type}
                          compact
                          className="w-full h-full"
                        />
                        {item.photo && (
                          <span className="absolute bottom-2 right-2 w-8 h-8 rounded-lg bg-ink/70 text-white flex items-center justify-center opacity-90 group-hover:opacity-100">
                            <ZoomIn className="w-4 h-4" aria-hidden="true" />
                          </span>
                        )}
                      </button>

                      {/* Main Info */}
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold text-white ${
                              item.type === 'found' ? 'bg-coral-600' : 'bg-steel-600'
                            }`}
                          >
                            {item.type === 'found' ? 'Found' : 'Lost'}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
                              item.status === 'returned'
                                ? 'bg-sage-50 text-sage-700'
                                : item.status === 'hidden'
                                  ? 'bg-steel-100 text-steel-800'
                                  : 'bg-steel-50 text-steel-700'
                            }`}
                          >
                            {item.status}
                          </span>
                          {flags > 0 && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-coral-50 text-coral-700">
                              <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                              <span className="tabular-nums">{flags}</span> report{flags === 1 ? '' : 's'}
                            </span>
                          )}
                        </div>

                        <h3 className="text-lg font-bold text-ink leading-snug break-words">
                          {item.title}
                        </h3>

                        <p className="text-xs sm:text-sm text-ink-muted">
                          {item.category} · {item.location} · {formatReadableDate(item.date)} · Posted{' '}
                          {formatTimeAgo(item.createdAt)}
                        </p>

                        <p className="text-sm text-ink whitespace-pre-wrap break-words leading-relaxed">
                          {item.description}
                        </p>

                        {item.type === 'found' && (
                          <p className="text-xs text-coral-700 font-medium">
                            {item.holding === 'submitted'
                              ? `Submitted at ${item.place || 'desk'} (${item.department || 'department'})`
                              : 'With finder'}
                          </p>
                        )}

                        {/* Poster & Student ID Row */}
                        <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-ink-muted">
                          <span className="font-semibold text-ink">{item.name}</span>
                          <span className="break-all">{item.email}</span>
                          {item.phone && <span className="tabular-nums">{item.phone}</span>}
                          <span className="inline-flex items-center gap-1.5">
                            <span className="font-mono text-xs bg-steel-50 text-steel-800 px-2 py-0.5 rounded-md">
                              {sid}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopyId(sid, itemCopyKey)}
                              aria-label={`Copy student ID ${sid}`}
                              className="min-h-[34px] px-2 rounded-lg text-steel-700 hover:bg-steel-50 inline-flex items-center gap-1 font-medium cursor-pointer"
                            >
                              {copiedKey === itemCopyKey ? (
                                <>
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                  Copy
                                </>
                              )}
                            </button>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Controls Bar: Status Switcher + Delete */}
                    <div className="pt-3 border-t border-line/70 flex flex-wrap items-center justify-between gap-3">
                      <div className="inline-flex items-center p-1 bg-canvas rounded-xl" role="group" aria-label={`Status for ${item.title}`}>
                        {(['open', 'returned', 'hidden'] as const).map((st) => {
                          const active = item.status === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              disabled={statusBusy || active}
                              onClick={() => void handleStatusChange(item.id, st)}
                              aria-pressed={active}
                              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer disabled:cursor-default ${
                                active
                                  ? st === 'returned'
                                    ? 'bg-sage-600 text-white'
                                    : st === 'hidden'
                                      ? 'bg-steel-800 text-white'
                                      : 'bg-steel-600 text-white'
                                  : 'text-ink-muted hover:text-ink disabled:opacity-50'
                              }`}
                            >
                              {st}
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setPendingDelete({
                            kind: 'item',
                            id: item.id,
                            title: item.title,
                          })
                        }
                        className="min-h-[44px] px-4 rounded-xl bg-coral-50 text-coral-700 text-xs font-semibold hover:bg-coral-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                        Delete post
                      </button>
                    </div>

                    {/* Comments under post */}
                    {item.comments.length > 0 && (
                      <div className="rounded-2xl bg-canvas p-3.5 space-y-2.5">
                        <p className="text-xs font-semibold text-ink-muted inline-flex items-center gap-1.5">
                          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Comments ({item.comments.length})
                        </p>
                        {item.comments.map((c) => {
                          const cSid = c.studentId || 'Unknown';
                          const cCopyKey = `c-${c.id}`;
                          return (
                            <div
                              key={c.id}
                              className="bg-surface rounded-xl p-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                                  <span className="font-semibold text-ink">{c.name}</span>
                                  <span className="text-ink-muted">{formatTimeAgo(c.createdAt)}</span>
                                  <span className="font-mono bg-steel-50 text-steel-800 px-1.5 py-0.5 rounded">
                                    {cSid}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => void handleCopyId(cSid, cCopyKey)}
                                    aria-label={`Copy commenter student ID ${cSid}`}
                                    className="min-h-[28px] px-1.5 rounded text-steel-700 hover:bg-steel-50 inline-flex items-center gap-1 font-medium cursor-pointer"
                                  >
                                    {copiedKey === cCopyKey ? (
                                      <Check className="w-3 h-3" aria-hidden="true" />
                                    ) : (
                                      <Copy className="w-3 h-3" aria-hidden="true" />
                                    )}
                                    {copiedKey === cCopyKey ? 'Copied' : 'Copy'}
                                  </button>
                                </div>
                                <p className="mt-1 text-sm text-ink whitespace-pre-wrap break-words">
                                  {c.text}
                                </p>
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  setPendingDelete({
                                    kind: 'comment',
                                    id: c.id,
                                    author: c.name,
                                    text: c.text,
                                  })
                                }
                                aria-label={`Delete comment by ${c.name}`}
                                className="self-start min-h-[38px] px-3 rounded-lg bg-coral-50 text-coral-700 text-xs font-semibold hover:bg-coral-100 inline-flex items-center gap-1 cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                Delete
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </section>
        )}
      </main>

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title={pendingDelete?.kind === 'item' ? 'Delete this post permanently?' : 'Delete this comment?'}
        message={
          pendingDelete?.kind === 'item'
            ? `"${pendingDelete.title}" along with its photo and comments will be permanently removed.`
            : pendingDelete
              ? `Remove the comment by ${pendingDelete.author}: "${pendingDelete.text.slice(0, 120)}"`
              : ''
        }
        confirmLabel={pendingDelete?.kind === 'item' ? 'Delete post' : 'Delete comment'}
        tone="danger"
        busy={deleteBusy}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => {
          if (!deleteBusy) setPendingDelete(null);
        }}
      />
    </div>
  );
}
