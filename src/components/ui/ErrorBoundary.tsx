import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { isChunkLoadError, reloadWithCacheRecovery } from '../../utils/lazyWithRetry';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  title?: string;
  description?: string;
  resetLabel?: string;
  onReset?: () => void;
  secondaryAction?: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isChunkError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '', isChunkError: false };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage:
        error instanceof Error ? error.message : 'An unexpected view rendering error occurred.',
      isChunkError: isChunkLoadError(error),
    };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('[ErrorBoundary] Caught component error:', error, info.componentStack);
  }

  handleReset = (): void => {
    if (this.state.isChunkError) {
      void reloadWithCacheRecovery(true);
      return;
    }
    this.setState({ hasError: false, errorMessage: '', isChunkError: false });
    this.props.onReset?.();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="noor-card mx-auto my-6 max-w-xl p-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-amber-500/25">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h3 className="text-base font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
            {this.props.title ?? 'Module Recovered Safely'}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-[#496584] dark:text-[#98B4D4]">
            {this.props.description ??
              'This section encountered a temporary display issue. Your offline data and all other tools remain unaffected.'}
          </p>
          {this.state.errorMessage && (
            <p className="mt-2 rounded-xl border border-sky-200 dark:border-sky-500/20 bg-sky-50/70 dark:bg-[#09172E] px-3 py-1.5 font-mono text-xs text-[#496584] dark:text-sky-200/80">
              {this.state.errorMessage}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={this.handleReset}
              className="noor-btn-3d inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              {this.props.resetLabel ?? 'Reload View'}
            </button>
            {this.props.secondaryAction}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
