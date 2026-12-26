import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigationStore } from '../../../application/stores/useNavigationStore';
import {
  AppRoute,
  buildBreadcrumbsForRoute,
  getParentRoute,
} from '../../../domain/navigation/AppRoute';

export function isPlainLeftClick(e: React.MouseEvent<HTMLAnchorElement>): boolean {
  return !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0;
}

export const BreadcrumbBar: React.FC = () => {
  const route = useNavigationStore((s) => s.route);
  const navigate = useNavigationStore((s) => s.navigate);
  const goBackOrParent = useNavigationStore((s) => s.goBackOrParent);

  const crumbs = buildBreadcrumbsForRoute(route);
  const parent = getParentRoute(route);

  if (crumbs.length === 0) return null;

  const handleCrumbClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    targetRoute: AppRoute,
    isCurrent: boolean
  ) => {
    if (!isPlainLeftClick(e)) return;
    e.preventDefault();
    if (!isCurrent) {
      navigate(targetRoute);
    }
  };

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
      <div className="flex flex-wrap items-center gap-3 min-w-0">
        {parent ? (
          <button
            type="button"
            onClick={goBackOrParent}
            aria-label={`Voltar para ${parent.label}`}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] transition-colors shrink-0 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
            <span>Voltar</span>
          </button>
        ) : null}

        <nav aria-label="Breadcrumbs" className="breadcrumb min-w-0">
          <ol className="flex flex-wrap items-center list-none m-0 p-0 text-xs sm:text-sm">
            {crumbs.map((item) => (
              <li key={item.href + item.label} className="inline-flex items-center min-w-0">
                <a
                  href={item.href}
                  aria-current={item.isCurrent ? 'page' : undefined}
                  onClick={(e) => handleCrumbClick(e, item.route, item.isCurrent)}
                  className={
                    item.isCurrent
                      ? 'font-semibold text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] rounded-sm'
                      : 'text-[var(--text-muted)] underline-offset-4 hover:underline hover:text-[var(--text)] focus-visible:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] rounded-sm transition-colors'
                  }
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </div>
    </div>
  );
};
