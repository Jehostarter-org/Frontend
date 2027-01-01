'use client';

import type { useRouter } from 'next/navigation';

type Router = ReturnType<typeof useRouter>;

/** `next` from the URL if it is a safe in-app path, otherwise the dashboard. */
export function safeNextPath(next: string | null | undefined): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard';
}

/**
 * Leave the sign-in page for `path`.
 *
 * A client-side navigation can stall (for example if a page's code file fails
 * to load), which left people signed in but still looking at the login form.
 * If we are still on the same page shortly after, load `path` directly.
 */
export function goAfterLogin(router: Router, path: string) {
  const startedOn = window.location.pathname;
  router.replace(path);
  window.setTimeout(() => {
    if (window.location.pathname === startedOn) window.location.assign(path);
  }, 2500);
}

/**
 * Where someone already signed in on this browser should go instead of the
 * login form, or null if they need to sign in. Mirrors the checks done right
 * after a sign-in (verify email, accept terms, then the app).
 */
export function signedInDestination(next: string | null | undefined): string | null {
  try {
    const token = localStorage.getItem('access_token');
    const hasSession = document.cookie.split('; ').includes('__session=1');
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (!token || !hasSession || !user) return null;
    if (!user.is_verified) return '/auth/verify-email';
    if (!user.accepted_terms) return '/auth/accept-terms';
    return safeNextPath(next);
  } catch {
    return null;
  }
}
