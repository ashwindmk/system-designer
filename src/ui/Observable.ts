/** Holds immutable state for React's useSyncExternalStore. */
export abstract class Observable<S> {
  private readonly listeners = new Set<() => void>();

  protected constructor(private state: S) {}

  readonly getSnapshot = (): S => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  protected setState(patch: Partial<S>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }
}
