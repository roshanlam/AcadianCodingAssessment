import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import "./ErrorBoundary.css";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onReset?: () => void;
  onReport?: (error: Error, info: ErrorInfo) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  errorCount: number;
}

class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
    errorCount: 0,
  };

  static getDerivedStateFromError(): Partial<State> {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    if (process.env.NODE_ENV !== "production") {
      // eslint-disable-next-line no-console
      console.error("ErrorBoundary:", error, errorInfo);
    }
    this.setState((prev) => ({
      error,
      errorInfo,
      errorCount: prev.errorCount + 1,
    }));
    this.props.onReport?.(error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    this.props.onReset?.();
  };

  handleReload = () => {
    if (typeof window !== "undefined") window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    if (this.props.fallback) return <>{this.props.fallback}</>;

    const isDev = process.env.NODE_ENV !== "production";

    return (
      <div className="errorBoundary" role="alert" aria-live="assertive">
        <div className="errorContent">
          <div className="errorIcon" aria-hidden>
            <AlertTriangle size={44} />
          </div>
          <h1>Oops! Something went wrong</h1>
          <p className="errorMessage">
            An unexpected error occurred. The app might not be working
            correctly.
          </p>

          {isDev && this.state.error && (
            <details className="errorDetails">
              <summary>Details (dev only)</summary>
              <div className="errorStack">
                <p className="errorName">
                  {this.state.error.name}: {this.state.error.message}
                </p>
                {this.state.error.stack ? (
                  <pre>{this.state.error.stack}</pre>
                ) : null}
                {this.state.errorInfo?.componentStack ? (
                  <pre>{this.state.errorInfo.componentStack}</pre>
                ) : null}
              </div>
            </details>
          )}

          <div className="errorActions">
            <button
              className="primaryButton"
              type="button"
              onClick={this.handleReset}
            >
              <RefreshCw size={18} aria-hidden /> Try Again
            </button>
            <button
              className="secondaryButton"
              type="button"
              onClick={this.handleReload}
            >
              Reload Page
            </button>
          </div>

          {this.state.errorCount > 2 && (
            <p className="errorHint">
              If this keeps happening, try clearing your browser cache or
              contact support.
            </p>
          )}
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
