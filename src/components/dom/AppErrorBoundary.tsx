import { Component, type ErrorInfo, type ReactNode } from 'react';

/** Shows a readable recovery panel instead of a blank page if the app fails to render. */
export default class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('SCORPIOUS_2.0 render failure', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="recovery-panel" role="alert">
        <p>SYSTEM FAULT / RECOVERY MODE</p>
        <h1>SCORPIOUS_2.0 — Engineering Collective</h1>
        <p>The interactive site could not load. Reload the page to try again.</p>
        <button type="button" onClick={() => window.location.reload()}>RELOAD</button>
      </main>
    );
  }
}
