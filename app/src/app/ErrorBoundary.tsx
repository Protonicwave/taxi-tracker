import { Component, type ErrorInfo, type ReactNode } from 'react';
import { isChunkLoadError, reloadOnceForChunkError } from '@/lib/chunkReload';
import { ErrorScreen } from './ErrorScreen';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  /** True once a failure has been caught below the boundary. */
  hasError: boolean;
  /** True while a guarded recovery reload is in flight — render nothing, not the fallback. */
  reloading: boolean;
}

/**
 * The app's single safety net. A load or render failure anywhere below this
 * boundary can never leave a blank white screen: a chunk-load failure triggers
 * one guarded, invisible reload (see `reloadOnceForChunkError`), and anything
 * else — or a second failure right after that reload — shows a calm, tappable
 * retry instead of a blank page.
 *
 * The detection is pure (in `getDerivedStateFromError`); the reload side effect
 * lives in `componentDidCatch` (the commit phase), so Strict Mode's double
 * render-phase invocation cannot double-fire it.
 *
 * This is the one deliberate class component in the codebase — error boundaries
 * have no hook equivalent.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, reloading: false };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    // Optimistically render nothing for a chunk-load error, assuming the reload
    // in componentDidCatch will fire; a spent one-shot flag flips this back to the
    // fallback there.
    return { hasError: true, reloading: isChunkLoadError(error) };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    // Surface the crash for logs without letting it reach the user as a blank screen.
    console.error('ErrorBoundary caught an error', error, info.componentStack);
    if (isChunkLoadError(error) && !reloadOnceForChunkError()) {
      // The one-shot reload was already spent this session: show the retry
      // fallback rather than looping.
      this.setState({ reloading: false });
    }
  }

  private handleRetry = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.reloading) {
      // A guarded reload is under way; render nothing so no fallback flashes
      // before the page navigates.
      return null;
    }
    if (this.state.hasError) {
      return <ErrorScreen onRetry={this.handleRetry} />;
    }
    return this.props.children;
  }
}
