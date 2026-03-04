export class ScanCancelledError extends Error {
  constructor(message = "Scan cancelled") {
    super(message);
    this.name = "ScanCancelledError";
  }
}

export function isScanCancelledError(error: unknown): error is ScanCancelledError {
  return error instanceof Error && error.name === "ScanCancelledError";
}
