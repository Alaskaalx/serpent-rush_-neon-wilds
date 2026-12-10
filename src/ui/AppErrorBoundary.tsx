import { Component, type ErrorInfo, type ReactNode } from 'react';

interface AppErrorBoundaryProps {
  readonly children: ReactNode;
  readonly scopeLabel?: string;
  readonly onReset?: () => void;
}

interface AppErrorBoundaryState {
  readonly hasError: boolean;
  readonly errorMessage: string;
}

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    const message =
      error instanceof Error
        ? error.message || error.name
        : typeof error === 'string'
          ? error
          : 'Unexpected runtime error';
    return {
      hasError: true,
      errorMessage: message,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error(
      `[AppErrorBoundary:${this.props.scopeLabel ?? 'root'}] Unhandled render error:`,
      error,
      errorInfo.componentStack,
    );
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    if (this.props.onReset) {
      this.props.onReset();
    } else if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isModalScope = Boolean(this.props.onReset);

    return (
      <div
        role="alert"
        data-testid="runtime-error-fallback"
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#081014]/95 p-6 text-center text-slate-100"
      >
        <div className="w-full max-w-md rounded-2xl border border-amber-400/35 bg-[#0f191e] p-6 shadow-2xl space-y-4">
          <h2 className="font-display text-xl font-bold text-amber-300">
            {isModalScope ? 'Panel Failed to Load' : 'Game Initialization Error'}
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            {isModalScope
              ? 'An optional interface module could not be loaded. You can return to the menu safely.'
              : 'Serpent Rush encountered a runtime error while rendering. Check browser WebGL2 support or reload the game.'}
          </p>
          <pre className="rounded-lg bg-[#081014] border border-slate-700/60 p-3 text-left text-xs text-rose-300 whitespace-pre-wrap break-words max-h-36 overflow-auto">
            {this.state.errorMessage}
          </pre>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={this.handleRetry}
              className="px-4 py-2.5 min-h-[44px] rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400 cursor-pointer"
            >
              {isModalScope ? 'Close Panel' : 'Reload Game'}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
