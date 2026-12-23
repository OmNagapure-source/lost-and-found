import type { ApiResponse, CreateItemPayload, ItemStatus, LostFoundItem } from '../types';
import { normalizeItem } from '../utils/helpers';

export const API_URL: string = (import.meta.env.VITE_API_URL || '').trim();

export function isApiConfigured(): boolean {
  return Boolean(API_URL && /^https?:\/\/.+/.test(API_URL));
}

async function postApi(
  payload: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<ApiResponse> {
  if (!isApiConfigured()) {
    return {
      ok: false,
      error: 'API URL is not configured. Set VITE_API_URL in your environment.',
    };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      error: 'You appear to be offline. Check your connection and try again.',
    };
  }

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain',
      },
      body: JSON.stringify(payload),
      signal,
    });

    const text = await response.text();
    let parsed: ApiResponse;
    try {
      parsed = JSON.parse(text) as ApiResponse;
    } catch {
      return {
        ok: false,
        error: response.ok
          ? 'Unexpected response from the server. Please try again.'
          : `Request failed (${response.status}). Please try again.`,
      };
    }

    if (!response.ok && parsed.ok !== false) {
      return { ok: false, error: `Request failed (${response.status}). Please try again.` };
    }

    return parsed;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return {
        ok: false,
        error: 'You appear to be offline. Check your connection and try again.',
      };
    }
    return {
      ok: false,
      error: 'Could not reach the server. Please check your connection and try again.',
    };
  }
}

export async function apiLogin(studentId: string): Promise<ApiResponse> {
  return postApi({ action: 'login', studentId });
}

export async function apiListItems(
  studentId: string,
  signal?: AbortSignal,
): Promise<{ ok: boolean; error?: string; items: LostFoundItem[] }> {
  const res = await postApi({ action: 'list', studentId }, signal);
  if (!res.ok) return { ok: false, error: res.error || 'Could not load items.', items: [] };
  const items = Array.isArray(res.items) ? res.items.map((x) => normalizeItem(x)) : [];
  return { ok: true, items };
}

export async function apiCreateItem(
  studentId: string,
  data: CreateItemPayload,
): Promise<ApiResponse> {
  return postApi({
    action: 'create',
    studentId,
    ...data,
  });
}

export async function apiToggleLike(studentId: string, id: string): Promise<ApiResponse> {
  return postApi({ action: 'like', studentId, id });
}

export async function apiAddComment(
  studentId: string,
  id: string,
  name: string,
  text: string,
): Promise<ApiResponse> {
  return postApi({ action: 'comment', studentId, id, name, text });
}

export async function apiReportItem(studentId: string, id: string): Promise<ApiResponse> {
  return postApi({ action: 'report', studentId, id });
}

export async function apiResolveItem(
  studentId: string,
  id: string,
  pin: string,
): Promise<ApiResponse> {
  return postApi({ action: 'resolve', studentId, id, pin });
}

export async function apiNotifyPoster(
  studentId: string,
  id: string,
  name: string,
  email: string,
  text: string,
): Promise<ApiResponse> {
  return postApi({ action: 'notify', studentId, id, name, email, text });
}

export async function apiAdminList(
  key: string,
  signal?: AbortSignal,
): Promise<{ ok: boolean; error?: string; items: LostFoundItem[] }> {
  const res = await postApi({ action: 'adminList', key }, signal);
  if (!res.ok) return { ok: false, error: res.error || 'Could not load admin data.', items: [] };
  const items = Array.isArray(res.items) ? res.items.map((x) => normalizeItem(x)) : [];
  return { ok: true, items };
}

export async function apiAdminStatus(
  key: string,
  id: string,
  status: ItemStatus,
): Promise<ApiResponse> {
  return postApi({ action: 'adminStatus', key, id, status });
}

export async function apiAdminDelete(key: string, id: string): Promise<ApiResponse> {
  return postApi({ action: 'adminDelete', key, id });
}

export async function apiAdminDeleteComment(key: string, id: string): Promise<ApiResponse> {
  return postApi({ action: 'adminDeleteComment', key, id });
}
