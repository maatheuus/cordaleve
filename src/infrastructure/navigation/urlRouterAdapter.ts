import {
  AppRoute,
  getDocumentTitleForRoute,
  parseUrlToRoute,
  serializeRouteToUrl,
} from '../../domain/navigation/AppRoute';
import { DetectionMode } from '../../domain/detection/types';

interface HistoryEntryState {
  cordaleveDepth?: number;
}

export function readCurrentRouteFromWindow(defaultMode: DetectionMode): AppRoute {
  if (typeof window === 'undefined') {
    return { kind: 'home' };
  }
  return parseUrlToRoute(window.location.pathname, window.location.search, defaultMode);
}

export function readCurrentHistoryDepth(): number {
  if (typeof window === 'undefined') return 0;
  const state = window.history.state as HistoryEntryState | null;
  return typeof state?.cordaleveDepth === 'number' ? state.cordaleveDepth : 0;
}

export function ensureInitialHistoryState(route: AppRoute): number {
  if (typeof window === 'undefined') return 0;
  const existing = window.history.state as HistoryEntryState | null;
  const depth = typeof existing?.cordaleveDepth === 'number' ? existing.cordaleveDepth : 0;
  const canonicalUrl = serializeRouteToUrl(route);
  const currentUrl = `${window.location.pathname}${window.location.search}`;

  if (typeof existing?.cordaleveDepth !== 'number' || currentUrl !== canonicalUrl) {
    window.history.replaceState({ ...existing, cordaleveDepth: depth }, '', canonicalUrl);
  }
  document.title = getDocumentTitleForRoute(route);
  return depth;
}

export function pushBrowserRoute(route: AppRoute, nextDepth: number): void {
  if (typeof window === 'undefined') return;
  const targetUrl = serializeRouteToUrl(route);
  const currentUrl = `${window.location.pathname}${window.location.search}`;
  if (currentUrl === targetUrl) {
    window.history.replaceState({ cordaleveDepth: readCurrentHistoryDepth() }, '', targetUrl);
  } else {
    window.history.pushState({ cordaleveDepth: nextDepth }, '', targetUrl);
  }
  document.title = getDocumentTitleForRoute(route);
}

export function replaceBrowserRoute(route: AppRoute, depth: number): void {
  if (typeof window === 'undefined') return;
  const targetUrl = serializeRouteToUrl(route);
  window.history.replaceState({ cordaleveDepth: depth }, '', targetUrl);
  document.title = getDocumentTitleForRoute(route);
}

export function syncDocumentTitle(route: AppRoute): void {
  if (typeof document === 'undefined') return;
  document.title = getDocumentTitleForRoute(route);
}
