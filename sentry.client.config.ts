import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

console.log('[Sentry Client] Initializing with DSN:', dsn ? 'DSN is set' : 'DSN is missing');

Sentry.init({
  dsn: dsn,
  
  debug: true, // Enable debug mode to see what's happening

  // Set tracesSampleRate to 1.0 to capture 100% of transactions for performance monitoring.
  // We recommend adjusting this value in production
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,

  // Capture Replay for 10% of all sessions,
  // plus for 100% of sessions with an error
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,

  // Note: if you want to override the automatic release value, do not set a
  // `release` value here - use the environment variable `SENTRY_RELEASE`, so
  // that it will also get attached to your source maps
  
  environment: process.env.NODE_ENV,
  
  // Ignore common errors
  ignoreErrors: [
    // Browser extensions
    'top.GLOBALS',
    'chrome-extension://',
    'moz-extension://',
    // MetaMask/Web3 user rejections
    'User rejected the request',
    'User denied transaction signature',
    'MetaMask Tx Signature: User denied transaction signature',
    // Network errors
    'NetworkError',
    'Failed to fetch',
    // ResizeObserver (common benign error)
    'ResizeObserver loop limit exceeded',
  ],
  
  beforeSend(event, hint) {
    // Log events in development
    if (process.env.NODE_ENV === 'development') {
      console.log('[Sentry] Event captured in dev:', event);
      // Still send to Sentry for testing
    }
    
    // Filter out wallet connection errors (user-initiated)
    const error = hint.originalException;
    if (error && typeof error === 'object' && 'message' in error) {
      const message = String(error.message).toLowerCase();
      if (
        message.includes('user rejected') ||
        message.includes('user denied') ||
        message.includes('user cancelled')
      ) {
        return null;
      }
    }
    
    return event;
  },
});
