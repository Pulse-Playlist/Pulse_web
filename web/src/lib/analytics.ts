'use client';

import type { Analytics } from 'firebase/analytics';

interface FirebaseEnvConfig {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  measurementId?: string;
}

function getFirebaseConfig(): FirebaseEnvConfig {
  return {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
  };
}

export function isFirebaseAnalyticsConfigured(config: FirebaseEnvConfig = getFirebaseConfig()): boolean {
  return Boolean(config.apiKey && config.projectId && config.appId && config.measurementId);
}

let analyticsPromise: Promise<Analytics | null> | null = null;

function getFirebaseAnalytics(): Promise<Analytics | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);

  const config = getFirebaseConfig();
  if (!isFirebaseAnalyticsConfigured(config)) return Promise.resolve(null);

  if (!analyticsPromise) {
    analyticsPromise = (async () => {
      try {
        const [{ getApp, getApps, initializeApp }, { getAnalytics, isSupported }] = await Promise.all([
          import('firebase/app'),
          import('firebase/analytics'),
        ]);
        if (!(await isSupported())) return null;
        const app = getApps().length > 0 ? getApp() : initializeApp(config);
        return getAnalytics(app);
      } catch {
        return null;
      }
    })();
  }

  return analyticsPromise;
}

export function trackEvent(
  name: string,
  params?: Record<string, string | number | boolean>
): void {
  if (typeof window === 'undefined') return;
  void getFirebaseAnalytics().then(async (analytics) => {
    if (!analytics) return;
    try {
      const { logEvent } = await import('firebase/analytics');
      logEvent(analytics, name, params);
    } catch {
      // Ignore analytics transport errors (e.g. ad blockers)
    }
  });
}

export function trackPageView(pagePath: string): void {
  if (typeof window === 'undefined') return;
  trackEvent('page_view', {
    page_path: pagePath,
    page_location: window.location.href,
  });
}
