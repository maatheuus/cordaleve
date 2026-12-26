import { create } from 'zustand';
import { DetectionMode } from '../../domain/detection/types';
import {
  AppRoute,
  AppTab,
  getActiveTabForRoute,
  getParentRoute,
  HistoryFilterMode,
  serializeRouteToUrl,
} from '../../domain/navigation/AppRoute';
import { ThemeMode } from '../../domain/settings/AppSettings';
import {
  ActiveCheckpoint,
  WorkoutSession,
} from '../../domain/workout/entities/WorkoutSession';
import { CaptureAspectRatio } from '../../domain/workout/value-objects/WorkoutCaptureSpec';
import {
  ensureInitialHistoryState,
  pushBrowserRoute,
  readCurrentHistoryDepth,
  readCurrentRouteFromWindow,
  replaceBrowserRoute,
  syncDocumentTitle,
} from '../../infrastructure/navigation/urlRouterAdapter';
import { useSettingsStore } from './useSettingsStore';
import { useWorkoutHistoryStore } from './useWorkoutHistoryStore';

export type { AppTab, HistoryFilterMode };

interface NavigationStoreState {
  route: AppRoute;
  historyDepth: number;
  lastVisitedSummarySession: WorkoutSession | null;
  navigate: (nextRoute: AppRoute, options?: { replace?: boolean }) => void;
  syncFromPopState: () => void;
  goBackOrParent: () => void;
  setTab: (tab: AppTab) => void;
  setHistoryFilter: (filter: HistoryFilterMode) => void;
  startNewWorkout: () => void;
  resumeWorkout: (checkpoint: ActiveCheckpoint) => void;
  abortWorkout: () => void;
  openCalibration: (mode: DetectionMode, origin?: 'home' | 'settings') => void;
  setCalibrateMode: (mode: DetectionMode) => void;
  closeCalibration: () => void;
  openSessionSummary: (
    session: WorkoutSession,
    options?: { isNew?: boolean; origin?: 'home' | 'history'; replace?: boolean }
  ) => void;
  updateSummaryCaptureParams: (patch: {
    captureOpen?: boolean;
    captureRatio?: CaptureAspectRatio;
    captureTheme?: ThemeMode | null;
  }) => void;
  syncActiveSummary: (session: WorkoutSession) => void;
  closeSummary: () => void;
}

const initialRoute = (() => {
  const defaultMode = useSettingsStore.getState().settings.mode;
  return readCurrentRouteFromWindow(defaultMode);
})();

const initialDepth = ensureInitialHistoryState(initialRoute);

export const useNavigationStore = create<NavigationStoreState>((set, get) => ({
  route: initialRoute,
  historyDepth: initialDepth,
  lastVisitedSummarySession: null,

  navigate: (nextRoute, options) => {
    const currentUrl = serializeRouteToUrl(get().route);
    const nextUrl = serializeRouteToUrl(nextRoute);
    const shouldReplace = Boolean(options?.replace) || currentUrl === nextUrl;

    if (shouldReplace) {
      const depth = get().historyDepth;
      replaceBrowserRoute(nextRoute, depth);
      set({ route: nextRoute });
    } else {
      const nextDepth = get().historyDepth + 1;
      pushBrowserRoute(nextRoute, nextDepth);
      set({ route: nextRoute, historyDepth: nextDepth });
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }
    }
  },

  syncFromPopState: () => {
    const defaultMode = useSettingsStore.getState().settings.mode;
    const nextRoute = readCurrentRouteFromWindow(defaultMode);
    const depth = readCurrentHistoryDepth();
    syncDocumentTitle(nextRoute);
    set({ route: nextRoute, historyDepth: depth });
  },

  /**
   * Safe hierarchical back navigation:
   * - If the user navigated here within the app (`historyDepth > 0`), triggers `window.history.back()`
   *   so browser Forward/Back history stays completely coherent.
   * - If the user opened a deep link directly (`historyDepth === 0`), navigates to the logical
   *   parent route instead of ejecting them out of the app.
   */
  goBackOrParent: () => {
    const { route, historyDepth, navigate } = get();
    const parent = getParentRoute(route);
    if (!parent) return;

    if (typeof window !== 'undefined' && historyDepth > 0) {
      window.history.back();
    } else {
      navigate(parent.route, { replace: false });
    }
  },

  setTab: (tab) => {
    const current = get().route;
    if (tab === 'home') {
      get().navigate({ kind: 'home' });
    } else if (tab === 'history') {
      const preservedFilter: HistoryFilterMode =
        current.kind === 'history'
          ? current.filter
          : current.kind === 'summary'
            ? current.historyFilter
            : 'all';
      get().navigate({ kind: 'history', filter: preservedFilter });
    } else {
      get().navigate({ kind: 'settings' });
    }
  },

  setHistoryFilter: (filter) => {
    get().navigate({ kind: 'history', filter }, { replace: true });
  },

  startNewWorkout: () => {
    get().navigate({ kind: 'workout', resume: false });
  },

  resumeWorkout: (_checkpoint) => {
    get().navigate({ kind: 'workout', resume: true });
  },

  abortWorkout: () => {
    get().navigate({ kind: 'home' }, { replace: true });
  },

  openCalibration: (mode, explicitOrigin) => {
    const currentTab = getActiveTabForRoute(get().route);
    const origin = explicitOrigin ?? (currentTab === 'settings' ? 'settings' : 'home');
    get().navigate({ kind: 'calibrate', mode, origin });
  },

  setCalibrateMode: (mode) => {
    const current = get().route;
    const origin = current.kind === 'calibrate' ? current.origin : 'home';
    get().navigate({ kind: 'calibrate', mode, origin }, { replace: true });
  },

  closeCalibration: () => {
    get().goBackOrParent();
  },

  openSessionSummary: (session, options) => {
    const current = get().route;
    const origin =
      options?.origin ?? (current.kind === 'history' ? 'history' : 'home');
    const historyFilter: HistoryFilterMode =
      current.kind === 'history' ? current.filter : 'all';

    set({ lastVisitedSummarySession: session });
    get().navigate(
      {
        kind: 'summary',
        sessionId: session.id,
        origin,
        historyFilter,
        isNew: Boolean(options?.isNew),
        captureOpen: false,
        captureRatio: '4:5',
        captureTheme: null,
      },
      { replace: options?.replace }
    );
  },

  updateSummaryCaptureParams: (patch) => {
    const current = get().route;
    if (current.kind !== 'summary') return;

    const nextCaptureOpen =
      patch.captureOpen !== undefined ? patch.captureOpen : current.captureOpen;
    const nextRoute: AppRoute = {
      ...current,
      captureOpen: nextCaptureOpen,
      captureRatio: patch.captureRatio ?? current.captureRatio,
      captureTheme:
        patch.captureTheme !== undefined ? patch.captureTheme : current.captureTheme,
    };

    // Opening or closing the capture modal pushes/pops cleanly or replaces query params
    const onlyFilterTweaked = current.captureOpen === nextCaptureOpen;
    get().navigate(nextRoute, { replace: onlyFilterTweaked });
  },

  syncActiveSummary: (session) => {
    set((state) =>
      state.lastVisitedSummarySession?.id === session.id
        ? { lastVisitedSummarySession: session }
        : state
    );
  },

  closeSummary: () => {
    const current = get().route;
    if (current.kind === 'summary' && current.isNew) {
      get().navigate({ kind: 'home' }, { replace: false });
      return;
    }
    get().goBackOrParent();
  },
}));

export function resolveActiveSummarySession(
  route: AppRoute,
  sessions: readonly WorkoutSession[],
  cached: WorkoutSession | null
): WorkoutSession | null {
  if (route.kind !== 'summary') return null;
  const fromStore = sessions.find((s) => s.id === route.sessionId);
  if (fromStore) return fromStore;
  if (cached && cached.id === route.sessionId) return cached;
  return null;
}

export function resolveResumeCheckpoint(route: AppRoute): ActiveCheckpoint | null {
  if (route.kind !== 'workout' || !route.resume) return null;
  return useWorkoutHistoryStore.getState().checkpoint;
}
