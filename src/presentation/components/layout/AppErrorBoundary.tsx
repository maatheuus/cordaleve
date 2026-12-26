import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class AppErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[CordaLeve] Unexpected UI error:', error.message, info.componentStack);
  }

  private handleReload = (): void => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text)] flex items-center justify-center p-6">
        <div className="max-w-sm w-full rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center space-y-4">
          <AlertTriangle className="h-10 w-10 text-[var(--paused)] mx-auto" />
          <div className="space-y-1.5">
            <h1 className="font-display text-xl font-bold">Algo saiu do esperado</h1>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Seus treinos salvos no aparelho continuam intactos. Recarregue o app para continuar.
            </p>
          </div>
          <button
            type="button"
            onClick={this.handleReload}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-5 text-sm font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Recarregar aplicativo</span>
          </button>
        </div>
      </div>
    );
  }
}
