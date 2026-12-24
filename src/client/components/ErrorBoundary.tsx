import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Render nothing on failure (useful for non-critical floating widgets). */
  silent?: boolean;
  /** Optional reset key (e.g. active page) that clears error state on navigation. */
  resetKey?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error boundary keeps the rest of the UniAtlas shell interactive.
  }

  render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.silent) return null;
      return (
        <section className="panel empty-compare-box" role="alert">
          <h3>Could not load this section</h3>
          <p>A network or module error interrupted loading. Try reloading this view.</p>
          <div style={{ display: "flex", gap: "8px", justifyContent: "center", marginTop: "12px" }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => this.setState({ hasError: false })}
            >
              Retry
            </button>
            <button
              type="button"
              className="btn btn-apply-schol btn-sm"
              onClick={() => window.location.reload()}
            >
              Reload page
            </button>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}
