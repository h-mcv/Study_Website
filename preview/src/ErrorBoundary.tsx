import { Component, type ReactNode } from 'react';

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (this.state.failed) {
      return (
        <main className="preview-content" role="alert">
          <h1>Preview unavailable</h1>
          <button type="button" onClick={() => location.reload()}>Reload preview</button>
        </main>
      );
    }
    return this.props.children;
  }
}
