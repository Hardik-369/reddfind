import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected interface error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('ReddFind ErrorBoundary:', error, errorInfo);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--rf-canvas)] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg p-6">
            <h2 className="text-lg font-semibold tracking-tight text-[var(--rf-ink)]">
              Something interrupted the workspace
            </h2>
            <p className="mt-2 text-sm text-[var(--rf-muted)]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 px-4 py-2 text-sm font-medium text-white bg-[var(--rf-accent)] hover:bg-[var(--rf-accent-hover)] rounded-md transition-colors cursor-pointer"
            >
              Reload ReddFind
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
