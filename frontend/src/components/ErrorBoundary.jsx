import React from "react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("[ErrorBoundary]", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main role="alert" className="wrap flex min-h-screen flex-col justify-center py-16">
        <h1 className="text-3xl">This page stopped working</h1>
        <p className="mt-3 max-w-measure text-graphite">
          Something in the app failed while showing this page. Reloading usually fixes it. Your uploaded documents are not affected.
        </p>
        {this.state.error?.message && (
          <pre className="mt-5 max-w-2xl overflow-x-auto rounded-md border border-rule bg-sheet p-3 text-xs text-graphite">
            {this.state.error.message}
          </pre>
        )}
        <div className="mt-6 flex gap-3">
          <button type="button" className="btn" onClick={() => window.location.reload()}>Reload the page</button>
          <a className="btn-quiet" href="/">Go to the home page</a>
        </div>
      </main>
    );
  }
}
