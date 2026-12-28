import React, { Component, type ReactNode, type ErrorInfo } from "react";
import { captureException } from "@/lib/sentry";
import { PageScene } from "@/components/world/PageScene";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error("[ErrorBoundary caught]:", error, errorInfo);
    captureException(error, {
      context: "ReactErrorBoundary",
      componentStack: errorInfo.componentStack,
    });
  }

  handleReset = (): void => {
    this.setState({ hasError: false, error: null });
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  override render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <PageScene
          tone="indigo"
          board="vermilion"
          short
          title="Something unexpected happened"
          lead="We encountered an issue displaying this component. You can reload the page or head back to safety."
        >
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" onClick={this.handleReset} className="btn btn-pot">
              Try again
            </button>
            <a href="/" className="btn btn-line">
              Go home
            </a>
          </div>
        </PageScene>
      );
    }

    return this.props.children;
  }
}
