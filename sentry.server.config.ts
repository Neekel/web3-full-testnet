import * as Sentry from "@sentry/nextjs";

console.log('[Sentry Server] Initializing with DSN:', process.env.NEXT_PUBLIC_SENTRY_DSN ? 'DSN is set' : 'DSN is missing');

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,

  debug: true, // Enable debug mode

  // Set tracesSampleRate to 1.0 to capture 100% of transactions for performance monitoring.
  tracesSampleRate: 1.0,

  // Note: if you want to override the automatic release value, do not set a
  // `release` value here - use the environment variable `SENTRY_RELEASE`, so
  // that it will also get attached to your source maps
  
  environment: process.env.NODE_ENV,
  
  // Ignore common errors
  ignoreErrors: [
    // Database connection timeouts (handled gracefully)
    'ECONNREFUSED',
    'ETIMEDOUT',
    // Rate limit errors (expected behavior)
    'Rate limit exceeded',
    // CSRF errors (handled by middleware)
    'CSRF token validation failed',
  ],
  
  beforeSend(event, hint) {
    // Log events in development but still send them for testing
    if (process.env.NODE_ENV === 'development') {
      console.log('[Sentry] Server event captured in dev:', event);
      // Still send to Sentry for testing
    }
    
    // Add custom context
    if (event.request) {
      event.tags = {
        ...event.tags,
        endpoint: event.request.url,
      };
    }
    
    return event;
  },
});
