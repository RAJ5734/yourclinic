import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Handled gracefully by fallback UI without crashing the app
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-surface text-on-surface flex items-center justify-center p-page-margin">
          <div className="w-full max-w-[400px] bg-surface-container-lowest rounded-xl p-gutter-xl border border-outline-variant/40 shadow-sm text-center flex flex-col gap-gutter-md">
            <div className="w-12 h-12 rounded-full bg-surface-container text-primary mx-auto flex items-center justify-center">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                refresh
              </span>
            </div>
            <h1 className="font-headline text-headline-md text-on-surface">
              Something went wrong
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Your saved health records are still safe on your device. Tap below to reload SS Clinic
              Care.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[48px] px-gutter-xl rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
