import { Camera, Search, Sparkles, Trash2, X } from 'lucide-react';
import { type ChangeEvent, type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  CATEGORIES,
  LOCATIONS,
  type HoldingType,
  type ItemType,
  type LostFoundItem,
} from '../types';
import { computeMatches, getTodayDateInput, resizeImageToBase64 } from '../utils/helpers';
import { apiCreateItem } from '../services/api';
import { ItemImage } from './ItemImage';

interface ReportModalProps {
  open: boolean;
  initialType: ItemType;
  studentId: string;
  allItems: LostFoundItem[];
  onClose: () => void;
  onSuccess: (type: ItemType) => void;
  onOpenMatch: (item: LostFoundItem) => void;
}

export function ReportModal({
  open,
  initialType,
  studentId,
  allItems,
  onClose,
  onSuccess,
  onOpenMatch,
}: ReportModalProps) {
  const [type, setType] = useState<ItemType>(initialType);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [location, setLocation] = useState<string>(LOCATIONS[0]);
  const [date, setDate] = useState<string>(getTodayDateInput());
  const [description, setDescription] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [holding, setHolding] = useState<HoldingType>('with_me');
  const [place, setPlace] = useState('');
  const [department, setDepartment] = useState('');
  const [code, setCode] = useState('');
  const [imageBase64, setImageBase64] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [resizing, setResizing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setType(initialType);
      setError('');
    }
  }, [open, initialType]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  const liveMatches = useMemo(() => {
    if (!open || !title.trim()) return [];
    return computeMatches({ type, category, location, title }, allItems);
  }, [open, type, category, location, title, allItems]);

  if (!open) return null;

  const isFound = type === 'found';

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setResizing(true);
    try {
      const result = await resizeImageToBase64(file, 800);
      setImageBase64(result.base64);
      setImagePreview(result.previewUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process the selected photo.');
    } finally {
      setResizing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const clearPhoto = () => {
    setImageBase64('');
    setImagePreview('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const resetForm = () => {
    setTitle('');
    setCategory(CATEGORIES[0]);
    setLocation(LOCATIONS[0]);
    setDate(getTodayDateInput());
    setDescription('');
    setName('');
    setEmail('');
    setPhone('');
    setPin('');
    setHolding('with_me');
    setPlace('');
    setDepartment('');
    setCode('');
    setImageBase64('');
    setImagePreview('');
    setError('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting || resizing) return;
    setError('');

    const cleanTitle = title.trim();
    const cleanDesc = description.trim();
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();
    const cleanPin = pin.trim();
    const cleanCode = code.trim();
    const cleanPlace = place.trim();
    const cleanDept = department.trim();

    if (!cleanTitle || !cleanDesc || !date || !cleanName || !cleanEmail) {
      setError('Please fill in all required fields.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (cleanPhone && !/^\d{10}$/.test(cleanPhone)) {
      setError('Phone number must be 10 digits or left empty.');
      return;
    }
    if (!/^\d{4}$/.test(cleanPin)) {
      setError('Create a 4-digit PIN to mark the item returned later.');
      return;
    }
    if (isFound) {
      if (!imageBase64) {
        setError('A photo is required for found items.');
        return;
      }
      if (holding === 'submitted' && (!cleanPlace || !cleanDept)) {
        setError('Enter both the place and department where you submitted the item.');
        return;
      }
    }
    if (!cleanCode) {
      setError('Enter the campus code at the end of the form.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiCreateItem(studentId, {
        code: cleanCode,
        type,
        title: cleanTitle,
        category,
        description: cleanDesc,
        location,
        date,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        pin: cleanPin,
        image: imageBase64,
        ...(isFound
          ? {
              holding,
              place: holding === 'submitted' ? cleanPlace : '',
              department: holding === 'submitted' ? cleanDept : '',
            }
          : {}),
      });
      if (!res.ok) {
        // Keep all form data intact on failure
        setError(res.error || 'Could not submit your report. Please try again.');
        return;
      }
      const createdType = type;
      resetForm();
      onSuccess(createdType);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4 bg-ink/45 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="w-full sm:max-w-xl max-h-[95dvh] sm:max-h-[90vh] bg-surface rounded-t-[28px] sm:rounded-[28px] shadow-[var(--shadow-float)] flex flex-col overflow-hidden animate-scale-in">
        {/* Sticky Header */}
        <div className="glass-bar border-b border-line/70 px-5 h-14 flex items-center justify-between gap-3 shrink-0">
          <h2 id="report-modal-title" className="text-lg font-bold text-ink tracking-tight">
            Report an item
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close report form"
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-full flex items-center justify-center text-ink-muted hover:text-ink hover:bg-canvas transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} noValidate className="overflow-y-auto overscroll-contain flex-1 p-5 sm:p-6 space-y-5">
          {/* Lost / Found Toggle */}
          <div className="grid grid-cols-2 gap-1.5 p-1.5 bg-canvas rounded-2xl" role="group" aria-label="Item type">
            <button
              type="button"
              onClick={() => {
                setType('lost');
                if (error) setError('');
              }}
              disabled={submitting}
              aria-pressed={!isFound}
              className={`min-h-[44px] rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
                !isFound
                  ? 'bg-steel-600 text-white shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              I Lost
            </button>
            <button
              type="button"
              onClick={() => {
                setType('found');
                if (error) setError('');
              }}
              disabled={submitting}
              aria-pressed={isFound}
              className={`min-h-[44px] rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
                isFound
                  ? 'bg-coral-600 text-white shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              I Found
            </button>
          </div>

          {/* Photo Upload */}
          <div>
            <span className="block text-sm font-semibold text-ink mb-1.5">
              Photo {isFound ? <span className="text-coral-700">*</span> : <span className="font-normal text-ink-muted">(optional)</span>}
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              disabled={submitting || resizing}
              className="sr-only"
              id="report-photo-input"
            />
            {imagePreview ? (
              <div className="relative rounded-2xl overflow-hidden bg-canvas">
                <img
                  src={imagePreview}
                  alt="Selected item preview"
                  className="w-full h-52 object-cover object-center"
                />
                <div className="absolute bottom-3 right-3 flex items-center gap-2">
                  <label
                    htmlFor="report-photo-input"
                    className="min-h-[44px] px-3.5 rounded-xl bg-white/95 text-ink text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm hover:bg-white cursor-pointer"
                  >
                    <Camera className="w-4 h-4" aria-hidden="true" />
                    Replace
                  </label>
                  <button
                    type="button"
                    onClick={clearPhoto}
                    disabled={submitting}
                    aria-label="Remove photo"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-ink/75 text-white inline-flex items-center justify-center hover:bg-ink cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              <label
                htmlFor="report-photo-input"
                className={`min-h-[112px] w-full rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-2 p-4 text-center transition-colors cursor-pointer ${
                  isFound
                    ? 'border-coral-200 bg-coral-50/50 hover:bg-coral-50 text-coral-700'
                    : 'border-steel-200 bg-steel-50/50 hover:bg-steel-50 text-steel-700'
                }`}
              >
                <Camera className="w-6 h-6" aria-hidden="true" />
                <span className="text-sm font-semibold">
                  {resizing ? 'Resizing photo...' : isFound ? 'Add a clear photo (required)' : 'Tap to upload a photo'}
                </span>
                <span className="text-xs text-ink-muted">
                  Automatically resized to max 800px JPEG
                </span>
              </label>
            )}
          </div>

          {/* Core Item Details */}
          <div className="space-y-4">
            <div>
              <label htmlFor="report-title" className="block text-sm font-semibold text-ink mb-1.5">
                Item title <span className="text-coral-700">*</span>
              </label>
              <input
                id="report-title"
                type="text"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={submitting}
                placeholder={isFound ? 'e.g. Black leather wallet' : 'e.g. Silver Casio calculator'}
                className="w-full min-h-[46px] px-4 rounded-xl bg-canvas border border-line text-sm text-ink focus:bg-white focus:border-steel-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="report-category" className="block text-sm font-semibold text-ink mb-1.5">
                  Category <span className="text-coral-700">*</span>
                </label>
                <select
                  id="report-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  disabled={submitting}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-canvas border border-line text-sm text-ink focus:bg-white focus:border-steel-500"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="report-location" className="block text-sm font-semibold text-ink mb-1.5">
                  Location <span className="text-coral-700">*</span>
                </label>
                <select
                  id="report-location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  disabled={submitting}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-canvas border border-line text-sm text-ink focus:bg-white focus:border-steel-500"
                >
                  {LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Live Possible Matches Suggestion */}
            {liveMatches.length > 0 && (
              <div className="rounded-2xl bg-steel-50/90 p-3.5 space-y-2">
                <p className="text-xs font-semibold text-steel-700">
                  Possible matches already posted
                </p>
                {liveMatches.map(({ item: m }) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenMatch(m);
                    }}
                    className="w-full p-2 rounded-xl bg-white hover:bg-steel-100/60 transition-colors flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <ItemImage
                      src={m.photo}
                      alt={m.title}
                      category={m.category}
                      type={m.type}
                      compact
                      className="w-11 h-11 rounded-lg shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-ink truncate">{m.title}</p>
                      <p className="text-[11px] text-ink-muted truncate">
                        {m.type === 'found' ? 'Found' : 'Lost'} · {m.location}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}

            <div>
              <label htmlFor="report-date" className="block text-sm font-semibold text-ink mb-1.5">
                Date {isFound ? 'found' : 'lost'} <span className="text-coral-700">*</span>
              </label>
              <input
                id="report-date"
                type="date"
                max={getTodayDateInput()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                disabled={submitting}
                className="w-full min-h-[46px] px-4 rounded-xl bg-canvas border border-line text-sm text-ink focus:bg-white focus:border-steel-500"
              />
            </div>

            <div>
              <label htmlFor="report-description" className="block text-sm font-semibold text-ink mb-1.5">
                Description <span className="text-coral-700">*</span>
              </label>
              <textarea
                id="report-description"
                rows={3}
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={submitting}
                placeholder="Describe distinctive marks, color, brand, or where exactly you saw it."
                className="w-full px-4 py-3 rounded-xl bg-canvas border border-line text-sm text-ink focus:bg-white focus:border-steel-500 resize-none"
              />
            </div>
          </div>

          {/* Found-only Holding Choice */}
          {isFound && (
            <div className="rounded-2xl bg-coral-50/60 p-4 space-y-3">
              <p className="text-sm font-semibold text-ink">
                Is it with you or submitted somewhere? <span className="text-coral-700">*</span>
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setHolding('with_me')}
                  disabled={submitting}
                  aria-pressed={holding === 'with_me'}
                  className={`min-h-[44px] px-3 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                    holding === 'with_me'
                      ? 'bg-coral-600 text-white font-semibold'
                      : 'bg-white text-ink hover:bg-coral-100/50'
                  }`}
                >
                  With me
                </button>
                <button
                  type="button"
                  onClick={() => setHolding('submitted')}
                  disabled={submitting}
                  aria-pressed={holding === 'submitted'}
                  className={`min-h-[44px] px-3 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                    holding === 'submitted'
                      ? 'bg-coral-600 text-white font-semibold'
                      : 'bg-white text-ink hover:bg-coral-100/50'
                  }`}
                >
                  Submitted
                </button>
              </div>
              {holding === 'submitted' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label htmlFor="report-place" className="block text-xs font-semibold text-ink mb-1">
                      Place / office <span className="text-coral-700">*</span>
                    </label>
                    <input
                      id="report-place"
                      type="text"
                      maxLength={120}
                      value={place}
                      onChange={(e) => setPlace(e.target.value)}
                      disabled={submitting}
                      placeholder="e.g. Security Desk"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-line text-sm text-ink focus:border-coral-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="report-dept" className="block text-xs font-semibold text-ink mb-1">
                      Department <span className="text-coral-700">*</span>
                    </label>
                    <input
                      id="report-dept"
                      type="text"
                      maxLength={120}
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      disabled={submitting}
                      placeholder="e.g. Main Gate Admin"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-line text-sm text-ink focus:border-coral-500"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Contact Info */}
          <div className="space-y-3.5 pt-2 border-t border-line/70">
            <p className="text-xs leading-relaxed text-ink-muted bg-steel-50 px-3.5 py-2.5 rounded-xl">
              Your <span className="font-semibold text-ink">name, email, and phone number</span> are
              visible to logged-in students so they can reach out about this item.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="report-name" className="block text-sm font-semibold text-ink mb-1.5">
                  Your name <span className="text-coral-700">*</span>
                </label>
                <input
                  id="report-name"
                  type="text"
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={submitting}
                  placeholder="Full name"
                  className="w-full min-h-[46px] px-4 rounded-xl bg-canvas border border-line text-sm text-ink focus:bg-white focus:border-steel-500"
                />
              </div>
              <div>
                <label htmlFor="report-phone" className="block text-sm font-semibold text-ink mb-1.5">
                  Phone <span className="font-normal text-ink-muted">(optional)</span>
                </label>
                <input
                  id="report-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  disabled={submitting}
                  placeholder="10-digit number"
                  className="w-full min-h-[46px] px-4 rounded-xl bg-canvas border border-line text-sm text-ink tabular-nums focus:bg-white focus:border-steel-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="report-email" className="block text-sm font-semibold text-ink mb-1.5">
                Email <span className="text-coral-700">*</span>
              </label>
              <input
                id="report-email"
                type="email"
                maxLength={120}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitting}
                placeholder="you@example.com"
                className="w-full min-h-[46px] px-4 rounded-xl bg-canvas border border-line text-sm text-ink focus:bg-white focus:border-steel-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="report-pin" className="block text-sm font-semibold text-ink mb-1.5">
                  4-digit PIN <span className="text-coral-700">*</span>
                </label>
                <input
                  id="report-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  disabled={submitting}
                  placeholder="••••"
                  className="w-full min-h-[46px] px-4 rounded-xl bg-canvas border border-line text-sm font-semibold tracking-[0.2em] text-ink tabular-nums focus:bg-white focus:border-steel-500"
                />
                <p className="mt-1 text-xs text-ink-muted">Used to mark the item returned.</p>
              </div>

              <div>
                <label htmlFor="report-code" className="block text-sm font-semibold text-ink mb-1.5">
                  Campus code <span className="text-coral-700">*</span>
                </label>
                <input
                  id="report-code"
                  type="text"
                  autoComplete="off"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  disabled={submitting}
                  placeholder="Department campus code"
                  className="w-full min-h-[46px] px-4 rounded-xl bg-canvas border border-line text-sm text-ink focus:bg-white focus:border-steel-500"
                />
                <p className="mt-1 text-xs text-ink-muted">Required only to submit a post.</p>
              </div>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="text-sm font-medium text-coral-700 bg-coral-50 px-4 py-3 rounded-xl"
            >
              {error}
            </p>
          )}

          {/* Submit Footer */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-[48px] px-5 rounded-2xl bg-canvas text-ink text-sm font-semibold hover:bg-steel-100/70 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || resizing}
              className={`flex-1 sm:flex-none min-h-[48px] px-6 rounded-2xl text-white text-sm font-semibold transition-all disabled:opacity-60 cursor-pointer whitespace-nowrap ${
                isFound
                  ? 'bg-coral-600 hover:bg-coral-700'
                  : 'bg-steel-600 hover:bg-steel-700'
              }`}
            >
              {submitting ? 'Submitting...' : isFound ? 'Post found item' : 'Post lost item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
