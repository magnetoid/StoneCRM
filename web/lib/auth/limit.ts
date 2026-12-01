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

export function createSignInLimit(now: () => number = Date.now): SignInLimit {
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
    blocked: (email) => recent(email).length >= MAX_WRONG,
    failed: (email) => wrong.set(key(email), [...recent(email), now()]),
    succeeded: (email) => void wrong.delete(key(email)),
  };
}

const shared = globalThis as typeof globalThis & { __monumentSignInLimit?: SignInLimit };

/** The app's one limit, kept across hot reloads in development. */
export function signInLimit(): SignInLimit {
  return (shared.__monumentSignInLimit ??= createSignInLimit());
}
