import { Component, type ErrorInfo, type ReactNode } from 'react';
import { isChunkLoadError, reloadOnceForChunkError } from '@/lib/chunkReload';
import { ErrorScreen } from './ErrorScreen';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  /** A guarded reload is in flight, so render nothing. */
  reloading: boolean;
}

/**
 * A chunk-load failure triggers one guarded reload; anything else, or a
 * repeat failure after that reload, shows a retry screen. The reload runs in
 * `componentDidCatch` so Strict Mode's double render cannot fire it twice.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, reloading: false };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    // Assume the reload will fire; componentDidCatch reverts this if the
    // one-shot guard is already spent.
    return { hasError: true, reloading: isChunkLoadError(error) };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('ErrorBoundary caught an error', error, info.componentStack);
    if (isChunkLoadError(error) && !reloadOnceForChunkError()) {
      this.setState({ reloading: false });
    }
  }

  private handleRetry = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.reloading) {
      return null;
    }
    if (this.state.hasError) {
      return <ErrorScreen onRetry={this.handleRetry} />;
    }
    return this.props.children;
  }
}
