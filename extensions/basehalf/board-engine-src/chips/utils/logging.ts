// Changed by BaseHalf (Pointa Labs), 2026-12-01, from rp2040js 1.4.3's src/utils/logging.ts: in place of the logger that
// printed to the console with the time of day and threw at an error, a logger that keeps the first messages of warnings
// and errors for its runner to say, prints nothing, reads no clock, and throws nothing, so that what a firmware does
// wrong is the chip's and not the run's end.

export interface Logger {
  debug(componentName: string, message: string): void;
  warn(componentName: string, message: string): void;
  error(componentName: string, message: string): void;
  info(componentName: string, message: string): void;
}

export enum LogLevel {
  Debug,
  Info,
  Warn,
  Error,
}

/** The most messages a kept log holds; those after it are counted. */
const KEPT_MOST = 20;

export class KeptLogger implements Logger {
  /** The first warnings and errors, each once, as `[component] message`. */
  readonly kept: string[] = [];
  /** How many warnings and errors there were in all. */
  count = 0;

  debug(): void {}

  info(): void {}

  warn(componentName: string, message: string): void {
    this.keep(componentName, message);
  }

  error(componentName: string, message: string): void {
    this.keep(componentName, message);
  }

  private keep(componentName: string, message: string) {
    this.count++;
    const line = `[${componentName}] ${message}`;
    if (this.kept.length < KEPT_MOST && !this.kept.includes(line)) {
      this.kept.push(line);
    }
  }
}
