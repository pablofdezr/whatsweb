export interface CredsSaverOptions {
  /** Told of every failed save; never expected to throw. */
  onError: (err: unknown) => void;
  /** True once the socket the credentials belong to is gone: saving stops. */
  stopped: () => boolean;
  /** Wait before retry number `attempt` (1, 2, ...). Defaults to 1 s doubling, capped at 60 s. */
  retryDelayMs?: (attempt: number) => number;
  /** For tests. */
  wait?: (ms: number) => Promise<void>;
}

/**
 * Saves the credentials on each `creds.update` without ever rejecting, so a store that is briefly
 * down (a database restarting) can't crash the process with an unhandled rejection. Saves run
 * one at a time and coalesce: Baileys mutates the same `creds` object, so one save after a burst
 * of updates writes the latest state. A failed save is reported and retried until it succeeds:
 * credentials that never reach the store mean a broken session after the next restart.
 */
export function createCredsSaver(
  save: () => Promise<void>,
  options: CredsSaverOptions,
): () => void {
  const retryDelayMs =
    options.retryDelayMs ?? ((attempt) => Math.min(1_000 * 2 ** (attempt - 1), 60_000));
  const wait = options.wait ?? ((ms) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  let running = false;
  let dirty = false;

  const report = (err: unknown): void => {
    try {
      options.onError(err);
    } catch {
      // Reporting must never stop the saving.
    }
  };

  const loop = async (): Promise<void> => {
    running = true;
    let attempt = 0;
    try {
      while (dirty && !options.stopped()) {
        dirty = false;
        try {
          await save();
          attempt = 0;
        } catch (err) {
          dirty = true;
          attempt += 1;
          report(err);
          await wait(retryDelayMs(attempt));
        }
      }
    } finally {
      running = false;
    }
  };

  return () => {
    dirty = true;
    if (!running) void loop().catch(report);
  };
}
