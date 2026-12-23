import {
  CheckCircle2,
  Heart,
  MapPin,
  MessageCircle,
  Search,
  Share2,
  Sparkles,
} from 'lucide-react';
import type { LostFoundItem } from '../types';
import { formatTimeAgo } from '../utils/helpers';
import { ItemImage } from './ItemImage';

interface FeedCardProps {
  item: LostFoundItem;
  likePending: boolean;
  onLike: (item: LostFoundItem) => void;
  onComment: (item: LostFoundItem) => void;
  onShare: (item: LostFoundItem) => void;
  onOpenDetails: (item: LostFoundItem) => void;
}

export function FeedCard({
  item,
  likePending,
  onLike,
  onComment,
  onShare,
  onOpenDetails,
}: FeedCardProps) {
  const isFound = item.type === 'found';
  const isReturned = item.status === 'returned';

  return (
    <article className="bg-surface rounded-[24px] overflow-hidden shadow-[var(--shadow-card)] flex flex-col transition-transform duration-200 hover:-translate-y-0.5">
      {/* Large Photo Trigger */}
      <button
        type="button"
        onClick={() => onOpenDetails(item)}
        className="relative block w-full aspect-[4/3] text-left focus-visible:outline-offset-[-2px] cursor-pointer overflow-hidden group"
        aria-label={`View details for ${item.title}`}
      >
        <ItemImage
          src={item.photo}
          alt={item.title}
          category={item.category}
          type={item.type}
          className="w-full h-full"
          imgClassName="object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div
          className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/35 to-transparent pointer-events-none"
          aria-hidden="true"
        />
        <div className="absolute top-3 left-3 flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold shadow-sm ${
              isFound
                ? 'bg-coral-600 text-white'
                : 'bg-steel-600 text-white'
            }`}
          >
            {isFound ? (
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {isFound ? 'Found' : 'Lost'}
          </span>

          {isReturned && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-sage-600 text-white shadow-sm">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Returned
            </span>
          )}
        </div>
      </button>

      {/* Card Body */}
      <div className="p-4 flex flex-col flex-1">
        <button
          type="button"
          onClick={() => onOpenDetails(item)}
          className="text-left group cursor-pointer focus-visible:rounded-lg"
        >
          <h3 className="text-[17px] font-semibold text-ink leading-snug line-clamp-2 group-hover:text-steel-700 transition-colors">
            {item.title}
          </h3>
        </button>

        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-muted">
          <span className="inline-flex items-center gap-1 min-w-0">
            <MapPin className="w-3.5 h-3.5 shrink-0 text-steel-500" aria-hidden="true" />
            <span className="truncate">{item.location}</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap">{formatTimeAgo(item.createdAt)}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{item.category}</span>
        </div>

        {/* Action Row */}
        <div className="mt-auto pt-4 flex items-center gap-1 border-t border-line/70">
          <button
            type="button"
            onClick={() => onLike(item)}
            disabled={likePending}
            aria-pressed={item.liked}
            aria-label={item.liked ? `Unlike ${item.title}` : `Like ${item.title}`}
            className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 text-sm font-medium transition-colors cursor-pointer disabled:opacity-60 ${
              item.liked
                ? 'bg-coral-50 text-coral-700'
                : 'text-ink-muted hover:bg-canvas hover:text-ink'
            }`}
          >
            <Heart
              className={`w-[18px] h-[18px] shrink-0 ${item.liked ? 'fill-coral-600 text-coral-600' : ''}`}
              aria-hidden="true"
            />
            <span className="tabular-nums">{item.likes}</span>
          </button>

          <button
            type="button"
            onClick={() => onComment(item)}
            aria-label={`Comment on ${item.title}`}
            className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 text-sm font-medium text-ink-muted hover:bg-canvas hover:text-ink transition-colors cursor-pointer"
          >
            <MessageCircle className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
            <span className="tabular-nums">{item.comments.length}</span>
          </button>

          <button
            type="button"
            onClick={() => onShare(item)}
            aria-label={`Share ${item.title}`}
            className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl inline-flex items-center justify-center text-ink-muted hover:bg-canvas hover:text-ink transition-colors cursor-pointer"
          >
            <Share2 className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onOpenDetails(item)}
            className="ml-auto min-h-[44px] px-3.5 rounded-xl bg-steel-50 text-steel-700 text-sm font-semibold hover:bg-steel-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Details
          </button>
        </div>
      </div>
    </article>
  );
}
