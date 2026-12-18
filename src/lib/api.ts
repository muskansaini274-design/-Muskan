import { auth } from './firebase';

// In-memory auth token only (never persisted to localStorage/sessionStorage)
let inMemoryToken: string | null = null;

export function setInMemoryToken(token: string | null) {
  inMemoryToken = token;
}

export function getInMemoryToken(): string | null {
  return inMemoryToken;
}

export function getGuestCartSession(): string {
  const key = 'vf_cart_session';
  try {
    let existing = window.localStorage.getItem(key);
    if (!existing) {
      existing = `sess_${Math.random().toString(36).slice(2)}_${Date.now().toString(36)}`;
      window.localStorage.setItem(key, existing);
    }
    return existing;
  } catch {
    return 'sess_fallback';
  }
}

async function resolveAuthHeader(): Promise<string | null> {
  if (inMemoryToken) {
    return `Bearer ${inMemoryToken}`;
  }
  const currentUser = auth.currentUser;
  if (currentUser) {
    try {
      const idToken = await currentUser.getIdToken();
      return `Bearer ${idToken}`;
    } catch {
      return null;
    }
  }
  return null;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  headers.set('x-cart-session', getGuestCartSession());

  const authHeader = await resolveAuthHeader();
  if (authHeader) {
    headers.set('Authorization', authHeader);
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const message =
      typeof data === 'object' && data && 'error' in data
        ? String((data as { error: string }).error)
        : `Request failed (${res.status})`;
    throw new Error(message);
  }

  return data as T;
}

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}
