import { Component, type ReactNode } from 'react';

/** Keeps a 3D scene or chunk-load failure inside the hero; the rest of the page stays up. */
export default class SceneErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
