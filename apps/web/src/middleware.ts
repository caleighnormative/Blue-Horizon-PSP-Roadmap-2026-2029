import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';

import { getClerkPublishableKey } from '~/lib/clerkPublishableKey';

const isProtectedRoute = createRouteMatcher(['/admin(.*)', '/demo(.*)']);

// Pass publishableKey explicitly from a runtime env var (no NEXT_PUBLIC_ prefix)
// so it is never inlined at Docker build time by Next.js/Turbopack.
// Falls back to NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY when unset (local dev, Heroku).
export default clerkMiddleware(
  async (auth, req) => {
    if (isProtectedRoute(req)) await auth.protect();
  },
  { publishableKey: getClerkPublishableKey() },
);

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
};
