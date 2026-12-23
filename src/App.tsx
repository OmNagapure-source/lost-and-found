import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ItemType, LostFoundItem, ToastMessage } from './types';
import {
  apiAdminList,
  apiListItems,
  apiToggleLike,
  isApiConfigured,
} from './services/api';
import {
  buildItemShareUrl,
  clearHash,
  copyToClipboard,
  parseHashRoute,
} from './utils/helpers';
import { AdminPanel } from './components/AdminPanel';
import { DetailModal } from './components/DetailModal';
import { LoginScreen } from './components/LoginScreen';
import { PhotoZoomModal } from './components/PhotoZoomModal';
import { ReportModal } from './components/ReportModal';
import { SetupScreen } from './components/SetupScreen';
import { StudentHome } from './components/StudentHome';
import { ToastStack } from './components/Toast';

const SESSION_STUDENT_KEY = 'clf_student_id';
const POLL_INTERVAL_MS = 30000;

export default function App() {
  const configured = isApiConfigured();

  const [studentId, setStudentId] = useState<string>(() => {
    try {
      return sessionStorage.getItem(SESSION_STUDENT_KEY) || '';
    } catch {
      return '';
    }
  });
  // Admin password lives in memory only — never saved to storage
  const [adminKey, setAdminKey] = useState<string>('');
  const [hashAdminRequested, setHashAdminRequested] = useState<boolean>(
    () => parseHashRoute().kind === 'admin',
  );
  const [pendingItemId, setPendingItemId] = useState<string>(() => {
    const parsed = parseHashRoute();
    return parsed.kind === 'item' ? parsed.itemId : '';
  });

  const [items, setItems] = useState<LostFoundItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [error, setError] = useState('');

  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [focusComment, setFocusComment] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportInitialType, setReportInitialType] = useState<ItemType>('lost');

  const [zoomPhoto, setZoomPhoto] = useState<{ src: string; alt: string } | null>(null);
  const [likePendingIds, setLikePendingIds] = useState<Set<string>>(new Set());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [offline, setOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  // Monotonic sequence counter to discard stale responses
  const requestSeqRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const itemsRef = useRef<LostFoundItem[]>([]);
  itemsRef.current = items;

  const showToast = useCallback((text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Online / offline detection
  useEffect(() => {
    const onOnline = () => {
      setOffline(false);
      showToast('Back online.', 'success');
    };
    const onOffline = () => {
      setOffline(true);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [showToast]);

  // Listen for hash changes (#admin and #item-ID)
  useEffect(() => {
    const onHashChange = () => {
      const route = parseHashRoute();
      if (route.kind === 'admin') {
        setHashAdminRequested(true);
      } else if (route.kind === 'item') {
        setPendingItemId(route.itemId);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Fetch student items with stale-response guard
  const fetchStudentItems = useCallback(
    async (sid: string, silent = false) => {
      if (!sid || !configured) return;
      const seq = ++requestSeqRef.current;
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      if (!silent) {
        setLoading(true);
      }
      try {
        const res = await apiListItems(sid, controller.signal);
        if (seq !== requestSeqRef.current) return; // Ignore stale response
        if (!res.ok) {
          if (!silent || itemsRef.current.length === 0) {
            setError(res.error || 'Could not load posts.');
          }
          setHasLoadedOnce(true);
          return;
        }
        setError('');
        setItems(res.items);
        setHasLoadedOnce(true);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (seq !== requestSeqRef.current) return;
        if (!silent) {
          setError('Could not load posts.');
          setHasLoadedOnce(true);
        }
      } finally {
        if (seq === requestSeqRef.current && !silent) {
          setLoading(false);
        }
      }
    },
    [configured],
  );

  // Fetch admin items with stale-response guard
  const fetchAdminItems = useCallback(
    async (key: string, silent = false) => {
      if (!key || !configured) return;
      const seq = ++requestSeqRef.current;
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      if (!silent) {
        setLoading(true);
      }
      try {
        const res = await apiAdminList(key, controller.signal);
        if (seq !== requestSeqRef.current) return; // Ignore stale response
        if (!res.ok) {
          setError(res.error || 'Could not load admin data.');
          return;
        }
        setError('');
        setItems(res.items);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (seq !== requestSeqRef.current) return;
        if (!silent) setError('Could not load admin data.');
      } finally {
        if (seq === requestSeqRef.current && !silent) {
          setLoading(false);
        }
      }
    },
    [configured],
  );

  // Initial load for student session
  useEffect(() => {
    if (!configured || adminKey || hashAdminRequested || !studentId) return;
    void fetchStudentItems(studentId, false);
  }, [configured, adminKey, hashAdminRequested, studentId, fetchStudentItems]);

  // 30-second background polling ONLY while tab is visible
  useEffect(() => {
    if (!configured) return;
    const isAdmin = Boolean(adminKey);
    const isStudent = !isAdmin && !hashAdminRequested && Boolean(studentId);
    if (!isAdmin && !isStudent) return;

    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (isAdmin) {
        void fetchAdminItems(adminKey, true);
      } else {
        void fetchStudentItems(studentId, true);
      }
    }, POLL_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        if (isAdmin) {
          void fetchAdminItems(adminKey, true);
        } else {
          void fetchStudentItems(studentId, true);
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [configured, adminKey, hashAdminRequested, studentId, fetchAdminItems, fetchStudentItems]);

  // Resolve deep-linked #item-ID once logged in and items are loaded
  useEffect(() => {
    if (!pendingItemId || !studentId || adminKey || hashAdminRequested || loading || !hasLoadedOnce) return;

    const found = items.find((i) => i.id === pendingItemId);
    if (found) {
      setSelectedItemId(found.id);
      setFocusComment(false);
    } else {
      showToast('That shared item could not be found or is no longer visible.', 'info');
    }
    setPendingItemId('');
    clearHash();
  }, [pendingItemId, studentId, adminKey, hashAdminRequested, loading, hasLoadedOnce, items, showToast]);

  const selectedItem = useMemo(
    () => (selectedItemId ? items.find((i) => i.id === selectedItemId) ?? null : null),
    [items, selectedItemId],
  );

  const handleStudentLogin = useCallback(
    (sid: string) => {
      try {
        sessionStorage.setItem(SESSION_STUDENT_KEY, sid);
      } catch {
        // Session storage unavailable; keep in memory
      }
      setAdminKey('');
      setHashAdminRequested(false);
      setStudentId(sid);
      setError('');
      setItems([]);
      setHasLoadedOnce(false);
      if (window.location.hash === '#admin') {
        clearHash();
      }
    },
    [],
  );

  const handleAdminLogin = useCallback((key: string, adminItems: LostFoundItem[]) => {
    abortControllerRef.current?.abort();
    requestSeqRef.current += 1;
    setHashAdminRequested(false);
    setAdminKey(key);
    setItems(adminItems);
    setHasLoadedOnce(true);
    setError('');
    setSelectedItemId(null);
    setReportOpen(false);
  }, []);

  const handleLogout = useCallback(() => {
    abortControllerRef.current?.abort();
    requestSeqRef.current += 1;
    try {
      sessionStorage.removeItem(SESSION_STUDENT_KEY);
    } catch {
      // Ignore storage failures
    }
    setStudentId('');
    setAdminKey('');
    setHashAdminRequested(false);
    setItems([]);
    setHasLoadedOnce(false);
    setError('');
    setSelectedItemId(null);
    setReportOpen(false);
    clearHash();
  }, []);

  const handleLike = useCallback(
    async (target: LostFoundItem) => {
      if (!studentId || likePendingIds.has(target.id)) return;
      setLikePendingIds((prev) => new Set(prev).add(target.id));

      // Optimistic toggle with rollback on failure
      const prevLiked = target.liked;
      const prevLikes = target.likes;
      setItems((curr) =>
        curr.map((it) =>
          it.id === target.id
            ? {
                ...it,
                liked: !prevLiked,
                likes: Math.max(0, prevLikes + (prevLiked ? -1 : 1)),
              }
            : it,
        ),
      );

      try {
        const res = await apiToggleLike(studentId, target.id);
        if (!res.ok) {
          setItems((curr) =>
            curr.map((it) =>
              it.id === target.id ? { ...it, liked: prevLiked, likes: prevLikes } : it,
            ),
          );
          showToast(res.error || 'Could not update like.', 'error');
        }
      } finally {
        setLikePendingIds((prev) => {
          const next = new Set(prev);
          next.delete(target.id);
          return next;
        });
      }
    },
    [studentId, likePendingIds, showToast],
  );

  const handleShare = useCallback(
    async (item: LostFoundItem) => {
      const url = buildItemShareUrl(item.id);
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({
            title: `${item.type === 'found' ? 'Found' : 'Lost'}: ${item.title}`,
            text: `Campus Lost & Found — ${item.title} (${item.location})`,
            url,
          });
          return;
        } catch (err) {
          // User cancelled share dialog — don't show error toast
          if (err instanceof DOMException && err.name === 'AbortError') return;
        }
      }
      const copied = await copyToClipboard(url);
      if (copied) {
        showToast('Link copied to clipboard.', 'success');
      } else {
        showToast('Could not copy link.', 'error');
      }
    },
    [showToast],
  );

  const handleOpenDetails = useCallback((item: LostFoundItem, shouldFocusComment = false) => {
    setSelectedItemId(item.id);
    setFocusComment(shouldFocusComment);
  }, []);

  const handleCloseDetails = useCallback(() => {
    setSelectedItemId(null);
    setFocusComment(false);
  }, []);

  if (!configured) {
    return <SetupScreen />;
  }

  // Admin Panel Screen
  if (adminKey) {
    return (
      <>
        <AdminPanel
          adminKey={adminKey}
          items={items}
          loading={loading}
          error={error}
          offline={offline}
          onRefresh={() => fetchAdminItems(adminKey, false)}
          onLogout={handleLogout}
          onZoomPhoto={(src, alt) => setZoomPhoto({ src, alt })}
          onToast={showToast}
        />
        <PhotoZoomModal
          src={zoomPhoto?.src ?? null}
          alt={zoomPhoto?.alt ?? ''}
          onClose={() => setZoomPhoto(null)}
        />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // Login Screen (also shown when #admin is requested)
  if (!studentId || hashAdminRequested) {
    return (
      <>
        <LoginScreen
          initialAdminMode={hashAdminRequested}
          hasPendingItem={Boolean(pendingItemId)}
          onStudentLogin={handleStudentLogin}
          onAdminLogin={handleAdminLogin}
          onClearAdminHash={() => {
            setHashAdminRequested(false);
            if (window.location.hash === '#admin') {
              clearHash();
            }
          }}
        />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // Student App Screen
  return (
    <>
      <StudentHome
        items={items}
        loading={loading}
        error={error}
        offline={offline}
        likePendingIds={likePendingIds}
        onRefresh={() => void fetchStudentItems(studentId, false)}
        onLogout={handleLogout}
        onOpenReport={(type) => {
          setReportInitialType(type);
          setReportOpen(true);
        }}
        onOpenDetails={handleOpenDetails}
        onLike={(it) => void handleLike(it)}
        onShare={(it) => void handleShare(it)}
      />

      <DetailModal
        item={selectedItem}
        allItems={items}
        studentId={studentId}
        focusComment={focusComment}
        likePending={selectedItem ? likePendingIds.has(selectedItem.id) : false}
        onClose={handleCloseDetails}
        onSelectItem={(it) => {
          setSelectedItemId(it.id);
          setFocusComment(false);
        }}
        onLike={(it) => void handleLike(it)}
        onShare={(it) => void handleShare(it)}
        onZoomPhoto={(src, alt) => setZoomPhoto({ src, alt })}
        onMutated={() => fetchStudentItems(studentId, true)}
        onToast={showToast}
      />

      <ReportModal
        open={reportOpen}
        initialType={reportInitialType}
        studentId={studentId}
        allItems={items}
        onClose={() => setReportOpen(false)}
        onOpenMatch={(matchItem) => handleOpenDetails(matchItem, false)}
        onSuccess={(createdType) => {
          setReportOpen(false);
          showToast(
            createdType === 'found'
              ? 'Found item posted. Thank you for helping!'
              : 'Lost item posted.',
            'success',
          );
          void fetchStudentItems(studentId, false);
        }}
      />

      <PhotoZoomModal
        src={zoomPhoto?.src ?? null}
        alt={zoomPhoto?.alt ?? ''}
        onClose={() => setZoomPhoto(null)}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
