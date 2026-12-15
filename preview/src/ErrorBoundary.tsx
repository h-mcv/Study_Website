import { NativeButton } from './ui/native-controls';
import { Component, type ReactNode } from 'react';
import {reportImprovementError} from './data/improvement-queue';

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch() {reportImprovementError('runtime','render-error');}

  override render() {
    if (this.state.failed) {
      return (
        <main className="preview-content" role="alert">
          <h1>Preview unavailable</h1>
          <NativeButton type="button" onClick={() => location.reload()}>Reload preview</NativeButton>
        </main>
      );
    }
    return this.props.children;
  }
}
