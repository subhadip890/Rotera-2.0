import React, { Component, type ReactNode, type ErrorInfo } from "react";
import { captureException } from "@/lib/sentry";
import { PageScene } from "@/components/world/PageScene";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error("[ErrorBoundary caught]:", error, errorInfo);
    captureException(error, {
      context: "ReactErrorBoundary",
      componentStack: errorInfo.componentStack,
    });
  }

  handleReset = (): void => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <PageScene
          tone="indigo"
          short
          title="Something unexpected happened"
          lead="This page stopped working. Your circle is safe on Stellar. Reload the page to go on."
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
