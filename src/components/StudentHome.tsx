import {
  ArrowRight,
  CheckCircle2,
  Home,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CATEGORIES,
  LOCATIONS,
  type ItemType,
  type LostFoundItem,
} from '../types';
import { formatTimeAgo, getGreeting } from '../utils/helpers';
import { FeedCard } from './FeedCard';
import { ItemImage } from './ItemImage';
import { SkeletonGrid } from './SkeletonGrid';
import { Wordmark } from './Wordmark';

interface StudentHomeProps {
  items: LostFoundItem[];
  loading: boolean;
  error: string;
  offline: boolean;
  likePendingIds: Set<string>;
  onRefresh: () => void;
  onLogout: () => void;
  onOpenReport: (type: ItemType) => void;
  onOpenDetails: (item: LostFoundItem, focusComment?: boolean) => void;
  onLike: (item: LostFoundItem) => void;
  onShare: (item: LostFoundItem) => void;
}

const PAGE_SIZE = 10;

export function StudentHome({
  items,
  loading,
  error,
  offline,
  likePendingIds,
  onRefresh,
  onLogout,
  onOpenReport,
  onOpenDetails,
  onLike,
  onShare,
}: StudentHomeProps) {
  const [tab, setTab] = useState<'home' | 'returned'>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [locationFilter, setLocationFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'returned'>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [scrolled, setScrolled] = useState(false);

  const feedAnchorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const y = window.scrollY;
        setScrolled((prev) => (prev ? y > 96 : y > 160));
        ticking = false;
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Reset pagination whenever filters change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [tab, searchQuery, typeFilter, categoryFilter, locationFilter, dateFilter, statusFilter]);

  const latestItems = useMemo(() => items.slice(0, 8), [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (tab === 'returned' && item.status !== 'returned') return false;
      if (tab === 'home' && statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (locationFilter !== 'all' && item.location !== locationFilter) return false;
      if (dateFilter && item.date !== dateFilter) return false;
      if (q) {
        const hay = `${item.title} ${item.description} ${item.location} ${item.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, tab, searchQuery, typeFilter, categoryFilter, locationFilter, dateFilter, statusFilter]);

  const shownItems = filteredItems.slice(0, visibleCount);
  const remainingCount = Math.max(0, filteredItems.length - shownItems.length);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    typeFilter !== 'all' ||
    categoryFilter !== 'all' ||
    locationFilter !== 'all' ||
    Boolean(dateFilter) ||
    statusFilter !== 'all';

  const clearFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setLocationFilter('all');
    setDateFilter('');
    setStatusFilter('all');
  };

  const handleViewAll = () => {
    setTab('home');
    clearFilters();
    feedAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-canvas pb-24 md:pb-12">
      {/* Desktop Top Bar (3 zones: wordmark, nav links, primary action) */}
      <header className="hidden md:flex sticky top-0 z-40 glass-bar border-b border-line/80">
        <div className="w-full max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              setTab('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-left cursor-pointer whitespace-nowrap shrink-0"
            aria-label="Campus Lost and Found home"
          >
            <Wordmark size="sm" />
          </button>

          <nav className="flex items-center gap-6 text-sm font-medium text-ink-muted" aria-label="Main navigation">
            <button
              type="button"
              onClick={() => setTab('home')}
              className={`min-h-[44px] px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'home'
                  ? 'text-steel-700 font-semibold underline underline-offset-8 decoration-2 decoration-steel-600'
                  : 'hover:text-ink'
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => setTab('returned')}
              className={`min-h-[44px] px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'returned'
                  ? 'text-sage-700 font-semibold underline underline-offset-8 decoration-2 decoration-sage-600'
                  : 'hover:text-ink'
              }`}
            >
              Returned
            </button>
            <button
              type="button"
              onClick={() => onOpenReport('lost')}
              className="min-h-[44px] px-1 hover:text-steel-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Report Lost
            </button>
            <button
              type="button"
              onClick={() => onOpenReport('found')}
              className="min-h-[44px] px-1 hover:text-coral-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Report Found
            </button>
          </nav>

          <button
            type="button"
            onClick={onLogout}
            className="min-h-[44px] px-4 rounded-xl bg-steel-50 text-steel-700 text-sm font-semibold hover:bg-steel-100 inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            Log out
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="w-full max-w-6xl mx-auto md:px-6 md:pt-6">
        {/* Offline Notice */}
        {offline && (
          <div
            role="status"
            className="mx-4 mt-3 md:mx-0 md:mt-0 md:mb-4 px-4 py-3 rounded-2xl bg-coral-50 text-coral-700 text-sm font-medium flex items-center gap-2.5"
          >
            <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>You are offline. Showing the last loaded posts.</span>
          </div>
        )}

        {/* Rounded Blue Header Banner */}
        <section className="bg-gradient-to-br from-steel-500 via-steel-600 to-steel-700 text-white rounded-b-[28px] md:rounded-[28px] px-4 pt-5 pb-6 sm:px-6 md:px-8 md:pt-7 md:pb-8 shadow-[var(--shadow-card)]">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="md:hidden mb-2">
                <Wordmark tone="light" size="md" />
              </div>
              <h1 className="text-xl sm:text-2xl md:text-[28px] font-bold tracking-tight leading-snug">
                {getGreeting()}
              </h1>
              <p className="text-sm text-steel-50/90 mt-0.5">
                {tab === 'returned'
                  ? 'Items reunited with their owners across campus.'
                  : 'Lost something or found an item? Help it get back home.'}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading || offline}
                aria-label="Refresh posts"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-[18px] h-[18px] ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Log out"
                className="md:hidden min-w-[44px] min-h-[44px] rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <LogOut className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Search Bar inside Rounded Header */}
          <div className="mt-5 relative max-w-xl">
            <Search
              className="w-5 h-5 text-steel-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search items, locations, or descriptions..."
              aria-label="Search lost and found items"
              className="w-full min-h-[48px] pl-11 pr-11 rounded-2xl bg-white text-ink placeholder:text-ink-muted/75 text-sm sm:text-[15px] shadow-sm focus:outline-2 focus:outline-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </section>

        {/* Category Chips */}
        <section aria-label="Filter by category" className="px-4 md:px-0 mt-5">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 md:mx-0 md:px-0 md:flex-wrap">
            {['all', ...CATEGORIES].map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  aria-pressed={active}
                  className={`min-h-[44px] px-4 rounded-2xl text-sm font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    active
                      ? 'bg-steel-600 text-white shadow-sm'
                      : 'bg-surface text-ink-muted hover:text-ink shadow-[var(--shadow-soft)]'
                  }`}
                >
                  {cat === 'all' ? 'All' : cat}
                </button>
              );
            })}
          </div>
        </section>

        {/* Two Side-by-Side Cards: I Lost & I Found (smoothly shrink on scroll) */}
        {tab === 'home' && (
          <section
            aria-label="Quick report actions"
            className={`px-4 md:px-0 mt-5 origin-top transition-[transform,opacity] duration-300 ease-out will-change-transform ${
              scrolled ? 'scale-[0.93] opacity-80' : 'scale-100 opacity-100'
            }`}
          >
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <button
                type="button"
                onClick={() => onOpenReport('lost')}
                className="group p-4 sm:p-6 rounded-[24px] text-left bg-gradient-to-br from-steel-500 to-steel-700 text-white shadow-[var(--shadow-card)] transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                    <Search className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <ArrowRight className="w-4 h-4 opacity-80 group-hover:translate-x-0.5 transition-transform shrink-0" aria-hidden="true" />
                </div>
                <p className="font-bold tracking-tight mt-4 text-lg sm:text-xl">I Lost</p>
                <p className="text-steel-50/90 text-xs sm:text-sm mt-0.5 leading-snug">
                  Report a missing item
                </p>
              </button>

              <button
                type="button"
                onClick={() => onOpenReport('found')}
                className="group p-4 sm:p-6 rounded-[24px] text-left bg-gradient-to-br from-coral-500 to-coral-600 text-white shadow-[var(--shadow-card)] transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="w-11 h-11 rounded-2xl bg-white/18 flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <ArrowRight className="w-4 h-4 opacity-80 group-hover:translate-x-0.5 transition-transform shrink-0" aria-hidden="true" />
                </div>
                <p className="font-bold tracking-tight mt-4 text-lg sm:text-xl">I Found</p>
                <p className="text-coral-50 text-xs sm:text-sm mt-0.5 leading-snug">
                  Help return an item
                </p>
              </button>
            </div>
          </section>
        )}

        {/* Latest Thumbnail Strip */}
        {tab === 'home' && latestItems.length > 0 && (
          <section aria-labelledby="latest-strip-heading" className="mt-6 px-4 md:px-0">
            <div className="flex items-center justify-between gap-3 mb-3">
              <h2 id="latest-strip-heading" className="text-lg font-bold text-ink tracking-tight">
                Latest
              </h2>
              <button
                type="button"
                onClick={handleViewAll}
                className="min-h-[44px] px-2 text-sm font-semibold text-steel-600 hover:text-steel-800 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                View all
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 md:mx-0 md:px-0">
              {latestItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenDetails(item)}
                  className="w-[132px] sm:w-[148px] shrink-0 bg-surface rounded-2xl overflow-hidden shadow-[var(--shadow-soft)] text-left hover:-translate-y-0.5 transition-transform cursor-pointer"
                >
                  <div className="relative aspect-[4/3]">
                    <ItemImage
                      src={item.photo}
                      alt={item.title}
                      category={item.category}
                      type={item.type}
                      compact
                      className="w-full h-full"
                    />
                    <span
                      className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[11px] font-semibold text-white ${
                        item.type === 'found' ? 'bg-coral-600' : 'bg-steel-600'
                      }`}
                    >
                      {item.type === 'found' ? 'Found' : 'Lost'}
                    </span>
                  </div>
                  <div className="p-2.5">
                    <p className="text-xs font-semibold text-ink truncate">{item.title}</p>
                    <p className="text-[11px] text-ink-muted truncate mt-0.5">
                      {formatTimeAgo(item.createdAt)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Sticky Compact Filter Bar (appears subtly on scroll or when filtering) */}
        <div
          ref={feedAnchorRef}
          className={`sticky top-0 md:top-16 z-30 mt-5 transition-all duration-200 ${
            scrolled
              ? 'glass-bar border-b border-line/80 shadow-[var(--shadow-soft)] py-2 px-4 md:px-0'
              : 'py-1 px-4 md:px-0'
          }`}
        >
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {/* All / Lost / Found Segmented Control */}
            <div className="inline-flex items-center p-1 bg-surface rounded-xl shadow-xs shrink-0">
              {(['all', 'lost', 'found'] as const).map((val) => {
                const active = typeFilter === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setTypeFilter(val)}
                    aria-pressed={active}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold capitalize whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? val === 'found'
                          ? 'bg-coral-600 text-white'
                          : 'bg-steel-600 text-white'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {val}
                  </button>
                );
              })}
            </div>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="min-h-[44px] px-3 rounded-xl bg-surface border border-line text-xs font-medium text-ink shrink-0 cursor-pointer"
            >
              <option value="all">Category: All</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by location"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="min-h-[44px] px-3 rounded-xl bg-surface border border-line text-xs font-medium text-ink shrink-0 cursor-pointer"
            >
              <option value="all">Location: All</option>
              {LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>

            <input
              type="date"
              aria-label="Filter by date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="min-h-[44px] px-3 rounded-xl bg-surface border border-line text-xs font-medium text-ink shrink-0"
            />

            {tab === 'home' && (
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'open' | 'returned')}
                className="min-h-[44px] px-3 rounded-xl bg-surface border border-line text-xs font-medium text-ink shrink-0 cursor-pointer"
              >
                <option value="all">Status: All</option>
                <option value="open">Open</option>
                <option value="returned">Returned</option>
              </select>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="min-h-[44px] px-3 rounded-xl bg-coral-50 text-coral-700 text-xs font-semibold hover:bg-coral-100 whitespace-nowrap shrink-0 inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Feed Section */}
        <section className="px-4 md:px-0 mt-4" aria-labelledby="feed-heading">
          <div className="flex items-center justify-between gap-3 mb-3.5">
            <h2 id="feed-heading" className="text-lg font-bold text-ink tracking-tight">
              {tab === 'returned' ? 'Returned items' : 'Campus feed'}
              {!loading && (
                <span className="ml-2 text-sm font-medium text-ink-muted tabular-nums">
                  {filteredItems.length}
                </span>
              )}
            </h2>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-2xl bg-coral-50 px-4 py-3.5 text-sm text-coral-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <span className="font-medium">{error}</span>
              <button
                type="button"
                onClick={onRefresh}
                className="min-h-[44px] px-4 rounded-xl bg-white text-coral-700 font-semibold hover:bg-coral-100/50 transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap"
              >
                Retry
              </button>
            </div>
          )}

          {loading && items.length === 0 ? (
            <SkeletonGrid count={6} />
          ) : shownItems.length === 0 ? (
            <div className="bg-surface rounded-[24px] p-8 sm:p-12 text-center shadow-[var(--shadow-soft)]">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-steel-50 text-steel-600 flex items-center justify-center mb-4">
                {tab === 'returned' ? (
                  <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
                ) : (
                  <Search className="w-7 h-7" aria-hidden="true" />
                )}
              </div>
              <h3 className="text-lg font-bold text-ink">
                {hasActiveFilters
                  ? 'No matching items found'
                  : tab === 'returned'
                    ? 'No returned items yet'
                    : 'No items posted yet'}
              </h3>
              <p className="mt-1.5 text-sm text-ink-muted max-w-sm mx-auto leading-relaxed">
                {hasActiveFilters
                  ? 'Try adjusting your search or clearing active filters.'
                  : tab === 'returned'
                    ? 'Once an item is marked returned with its PIN, it will show up here.'
                    : 'Be the first to report a lost or found item on campus.'}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="min-h-[44px] px-5 rounded-xl bg-steel-600 text-white text-sm font-semibold hover:bg-steel-700 transition-colors cursor-pointer"
                  >
                    Clear filters
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenReport('lost')}
                    className="min-h-[44px] px-5 rounded-xl bg-steel-600 text-white text-sm font-semibold hover:bg-steel-700 transition-colors cursor-pointer"
                  >
                    Report an item
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {shownItems.map((item) => (
                  <FeedCard
                    key={item.id}
                    item={item}
                    likePending={likePendingIds.has(item.id)}
                    onLike={onLike}
                    onComment={(target) => onOpenDetails(target, true)}
                    onShare={onShare}
                    onOpenDetails={(target) => onOpenDetails(target, false)}
                  />
                ))}
              </div>

              {remainingCount > 0 && (
                <div className="mt-6 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                    className="min-h-[48px] px-7 rounded-2xl bg-surface text-steel-700 text-sm font-semibold shadow-[var(--shadow-soft)] hover:bg-steel-50 transition-colors cursor-pointer"
                  >
                    Show more ({remainingCount} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      {/* Mobile Bottom Navigation Bar: Home, +, Returned */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 glass-bar border-t border-line/80 pb-safe"
      >
        <div className="grid grid-cols-3 items-center h-16 px-2">
          <button
            type="button"
            onClick={() => {
              setTab('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-current={tab === 'home' ? 'page' : undefined}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
              tab === 'home' ? 'text-steel-700' : 'text-ink-muted'
            }`}
          >
            <Home className="w-[22px] h-[22px]" aria-hidden="true" />
            <span className="text-[11px] font-semibold leading-none">Home</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenReport('lost')}
            aria-label="Report lost or found item"
            className="mx-auto min-w-[52px] min-h-[48px] rounded-2xl bg-steel-600 text-white shadow-[var(--shadow-card)] flex items-center justify-center hover:bg-steel-700 active:scale-95 transition-all cursor-pointer"
          >
            <Plus className="w-6 h-6" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setTab('returned');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-current={tab === 'returned' ? 'page' : undefined}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
              tab === 'returned' ? 'text-sage-700' : 'text-ink-muted'
            }`}
          >
            <CheckCircle2 className="w-[22px] h-[22px]" aria-hidden="true" />
            <span className="text-[11px] font-semibold leading-none">Returned</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
