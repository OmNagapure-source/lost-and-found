import {
  Backpack,
  BookOpen,
  CreditCard,
  KeyRound,
  Package,
  Shirt,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ItemType } from '../types';

interface ItemImageProps {
  src: string;
  alt: string;
  category: string;
  type: ItemType;
  className?: string;
  imgClassName?: string;
  compact?: boolean;
}

function getCategoryIcon(category: string) {
  switch (category) {
    case 'Electronics':
      return Smartphone;
    case 'ID Card':
      return CreditCard;
    case 'Keys':
      return KeyRound;
    case 'Wallet':
      return Wallet;
    case 'Books':
      return BookOpen;
    case 'Clothing':
      return Shirt;
    case 'Bag':
      return Backpack;
    default:
      return Package;
  }
}

export function ItemImage({
  src,
  alt,
  category,
  type,
  className = '',
  imgClassName = 'object-cover object-center',
  compact = false,
}: ItemImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const showImage = Boolean(src && !failed);
  const Icon = getCategoryIcon(category);

  return (
    <div
      className={`relative overflow-hidden ${
        type === 'found'
          ? 'bg-gradient-to-br from-coral-50 via-coral-100/80 to-white'
          : 'bg-gradient-to-br from-steel-50 via-steel-100/80 to-white'
      } ${className}`}
    >
      {showImage ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`w-full h-full ${imgClassName}`}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-2 select-none p-4 text-center">
          <div
            className={`${
              compact ? 'w-9 h-9 rounded-xl' : 'w-14 h-14 rounded-2xl'
            } flex items-center justify-center ${
              type === 'found' ? 'bg-white/80 text-coral-600' : 'bg-white/80 text-steel-600'
            }`}
          >
            <Icon className={compact ? 'w-5 h-5' : 'w-7 h-7'} aria-hidden="true" />
          </div>
          {!compact && (
            <span className="text-xs font-medium text-ink-muted">No photo attached</span>
          )}
        </div>
      )}
    </div>
  );
}
