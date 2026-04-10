import React from "react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    // Error is intentionally isolated per page-level boundary.
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="app-shell">
          <div className="glass-strong mx-auto mt-10 max-w-xl p-8 text-center">
            <h2 className="text-2xl font-bold text-emerald-50">Something went wrong</h2>
            <p className="mt-2 text-sm text-emerald-100/80">Please reload this page to continue.</p>
            <button className="btn-primary mt-6" type="button" onClick={() => window.location.reload()}>
            Retry
            </button>
          </div>
        </section>
      );
    }

    return this.props.children;
  }
}
