// A limit on wrong passwords per email, so nobody can guess a staff password by trying thousands.
// The sign-in action calls the login library directly, and the library's own limit only guards its
// HTTP routes, so the action keeps this one.
//
// Kept in memory: the app runs as one container, and a restart clearing the count is acceptable.
// It counts per email, not per address: behind Coolify's proxy the visitor's address isn't known
// reliably yet.

export const MAX_WRONG = 5;
export const WINDOW_MS = 15 * 60 * 1000;

export type SignInLimit = {
  /** Whether this email has had too many wrong tries lately. */
  blocked(email: string): boolean;
  failed(email: string): void;
  /** A right password forgets the wrong tries. */
  succeeded(email: string): void;
};

export function createSignInLimit(now: () => number = Date.now, max: number = MAX_WRONG): SignInLimit {
  const wrong = new Map<string, number[]>();
  const key = (email: string) => email.trim().toLowerCase();
  const recent = (email: string) => {
    const since = now() - WINDOW_MS;
    const times = (wrong.get(key(email)) ?? []).filter((t) => t > since);
    if (times.length) wrong.set(key(email), times);
    else wrong.delete(key(email));
    return times;
  };
  return {
    blocked: (email) => recent(email).length >= max,
    failed: (email) => wrong.set(key(email), [...recent(email), now()]),
    succeeded: (email) => void wrong.delete(key(email)),
  };
}

/** Sign-in links one email may ask for in the window, so nobody can fill a colleague's inbox. */
export const MAX_LINKS = 3;

const shared = globalThis as typeof globalThis & {
  __monumentSignInLimit?: SignInLimit;
  __monumentLinkLimit?: SignInLimit;
};

/** The app's one limit, kept across hot reloads in development. */
export function signInLimit(): SignInLimit {
  return (shared.__monumentSignInLimit ??= createSignInLimit());
}

/** The limit on links asked for per email: `failed` counts one asked for. */
export function linkLimit(): SignInLimit {
  return (shared.__monumentLinkLimit ??= createSignInLimit(Date.now, MAX_LINKS));
}
