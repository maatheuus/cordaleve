import { DetectionMode, isDetectionMode } from '../detection/types';
import { isThemeMode, ThemeMode } from '../settings/AppSettings';
import { CaptureAspectRatio } from '../workout/value-objects/WorkoutCaptureSpec';

export type AppTab = 'home' | 'history' | 'settings';

export type HistoryFilterMode = 'all' | DetectionMode;

export type AppRoute =
  | { kind: 'home' }
  | { kind: 'history'; filter: HistoryFilterMode }
  | { kind: 'settings' }
  | {
      kind: 'calibrate';
      mode: DetectionMode;
      origin: 'home' | 'settings';
    }
  | {
      kind: 'workout';
      resume: boolean;
    }
  | {
      kind: 'summary';
      sessionId: string;
      origin: 'home' | 'history';
      historyFilter: HistoryFilterMode;
      isNew: boolean;
      captureOpen: boolean;
      captureRatio: CaptureAspectRatio;
      captureTheme: ThemeMode | null;
    };

export interface BreadcrumbItem {
  label: string;
  href: string;
  route: AppRoute;
  isCurrent: boolean;
}

const SAFE_SESSION_ID_RE = /^[a-zA-Z0-9_-]{3,80}$/;

export function isHistoryFilterMode(value: unknown): value is HistoryFilterMode {
  return value === 'all' || isDetectionMode(value);
}

function parseCaptureRatio(value: string | null): CaptureAspectRatio {
  return value === '9:16' ? '9:16' : '4:5';
}

export function parseUrlToRoute(
  pathname: string,
  search: string,
  defaultMode: DetectionMode = 'camera'
): AppRoute {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search);

  if (cleanPath === '/historico') {
    const rawFilter = params.get('modo');
    return {
      kind: 'history',
      filter: isHistoryFilterMode(rawFilter) ? rawFilter : 'all',
    };
  }

  if (cleanPath === '/ajustes') {
    return { kind: 'settings' };
  }

  if (cleanPath === '/calibrar') {
    const rawMode = params.get('modo');
    const rawOrigin = params.get('origem');
    return {
      kind: 'calibrate',
      mode: isDetectionMode(rawMode) ? rawMode : defaultMode,
      origin: rawOrigin === 'ajustes' ? 'settings' : 'home',
    };
  }

  if (cleanPath === '/treinar') {
    return {
      kind: 'workout',
      resume: params.get('retomar') === '1',
    };
  }

  const historySummaryMatch = /^\/historico\/treino\/([^/]+)$/.exec(cleanPath);
  const directSummaryMatch = /^\/treino\/([^/]+)$/.exec(cleanPath);
  const match = historySummaryMatch ?? directSummaryMatch;

  if (match) {
    let decodedId = '';
    try {
      decodedId = decodeURIComponent(match[1]);
    } catch {
      return { kind: 'home' };
    }

    if (!SAFE_SESSION_ID_RE.test(decodedId)) {
      return { kind: 'home' };
    }

    const rawFilter = params.get('modo');
    const rawTheme = params.get('tema');

    return {
      kind: 'summary',
      sessionId: decodedId,
      origin: historySummaryMatch ? 'history' : 'home',
      historyFilter: isHistoryFilterMode(rawFilter) ? rawFilter : 'all',
      isNew: params.get('novo') === '1',
      captureOpen: params.get('captura') === '1',
      captureRatio: parseCaptureRatio(params.get('formato')),
      captureTheme: isThemeMode(rawTheme) ? rawTheme : null,
    };
  }

  return { kind: 'home' };
}

export function serializeRouteToUrl(route: AppRoute): string {
  switch (route.kind) {
    case 'home':
      return '/';

    case 'history': {
      if (route.filter === 'all') return '/historico';
      const params = new URLSearchParams({ modo: route.filter });
      return `/historico?${params.toString()}`;
    }

    case 'settings':
      return '/ajustes';

    case 'calibrate': {
      const params = new URLSearchParams({ modo: route.mode });
      if (route.origin === 'settings') {
        params.set('origem', 'ajustes');
      }
      return `/calibrar?${params.toString()}`;
    }

    case 'workout': {
      if (!route.resume) return '/treinar';
      return '/treinar?retomar=1';
    }

    case 'summary': {
      const basePath =
        route.origin === 'history'
          ? `/historico/treino/${encodeURIComponent(route.sessionId)}`
          : `/treino/${encodeURIComponent(route.sessionId)}`;
      const params = new URLSearchParams();

      if (route.origin === 'history' && route.historyFilter !== 'all') {
        params.set('modo', route.historyFilter);
      }
      if (route.isNew) {
        params.set('novo', '1');
      }
      if (route.captureOpen) {
        params.set('captura', '1');
        if (route.captureRatio !== '4:5') {
          params.set('formato', route.captureRatio);
        }
        if (route.captureTheme) {
          params.set('tema', route.captureTheme);
        }
      }

      const qs = params.toString();
      return qs ? `${basePath}?${qs}` : basePath;
    }
  }
}

export function getActiveTabForRoute(route: AppRoute): AppTab {
  switch (route.kind) {
    case 'history':
      return 'history';
    case 'settings':
      return 'settings';
    case 'calibrate':
      return route.origin === 'settings' ? 'settings' : 'home';
    case 'summary':
      return route.origin === 'history' ? 'history' : 'home';
    case 'home':
    case 'workout':
      return 'home';
  }
}

export function getParentRoute(route: AppRoute): { label: string; route: AppRoute } | null {
  switch (route.kind) {
    case 'home':
      return null;
    case 'history':
    case 'settings':
    case 'workout':
      return { label: 'Início', route: { kind: 'home' } };
    case 'calibrate':
      return route.origin === 'settings'
        ? { label: 'Ajustes', route: { kind: 'settings' } }
        : { label: 'Início', route: { kind: 'home' } };
    case 'summary':
      return route.origin === 'history'
        ? {
            label: 'Histórico',
            route: { kind: 'history', filter: route.historyFilter },
          }
        : { label: 'Início', route: { kind: 'home' } };
  }
}

export function buildBreadcrumbsForRoute(route: AppRoute): BreadcrumbItem[] {
  const homeCrumb: BreadcrumbItem = {
    label: 'Início',
    href: '/',
    route: { kind: 'home' },
    isCurrent: false,
  };

  switch (route.kind) {
    case 'home':
    case 'workout':
      return [];

    case 'history':
      return [
        homeCrumb,
        {
          label: 'Histórico',
          href: serializeRouteToUrl(route),
          route,
          isCurrent: true,
        },
      ];

    case 'settings':
      return [
        homeCrumb,
        {
          label: 'Ajustes',
          href: '/ajustes',
          route,
          isCurrent: true,
        },
      ];

    case 'calibrate': {
      const calCrumb: BreadcrumbItem = {
        label: route.mode === 'camera' ? 'Calibração (Câmera)' : 'Calibração (Bolso)',
        href: serializeRouteToUrl(route),
        route,
        isCurrent: true,
      };
      if (route.origin === 'settings') {
        return [
          homeCrumb,
          {
            label: 'Ajustes',
            href: '/ajustes',
            route: { kind: 'settings' },
            isCurrent: false,
          },
          calCrumb,
        ];
      }
      return [homeCrumb, calCrumb];
    }

    case 'summary': {
      const summaryCrumb: BreadcrumbItem = {
        label: route.isNew ? 'Resumo do treino' : 'Detalhes do treino',
        href: serializeRouteToUrl(route),
        route,
        isCurrent: true,
      };
      if (route.origin === 'history') {
        const histRoute: AppRoute = { kind: 'history', filter: route.historyFilter };
        return [
          homeCrumb,
          {
            label: 'Histórico',
            href: serializeRouteToUrl(histRoute),
            route: histRoute,
            isCurrent: false,
          },
          summaryCrumb,
        ];
      }
      return [homeCrumb, summaryCrumb];
    }
  }
}

export function getDocumentTitleForRoute(route: AppRoute): string {
  const base = 'CordaLeve';
  switch (route.kind) {
    case 'home':
      return 'CordaLeve — Rastreador de Pulo de Corda';
    case 'history':
      return `Histórico | ${base}`;
    case 'settings':
      return `Ajustes | ${base}`;
    case 'calibrate':
      return `Calibração | ${base}`;
    case 'workout':
      return `Treino ativo | ${base}`;
    case 'summary':
      return `${route.isNew ? 'Resumo do treino' : 'Detalhes do treino'} | ${base}`;
  }
}
