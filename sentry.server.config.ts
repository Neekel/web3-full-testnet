import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,

  // Set tracesSampleRate to 1.0 to capture 100% of transactions for performance monitoring.
  // We recommend adjusting this value in production
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,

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
    // Don't send events in development
    if (process.env.NODE_ENV === 'development') {
      console.log('[Sentry] Server event captured (not sent in dev):', event);
      return null;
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
