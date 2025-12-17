export enum ExitCode {
  Success = 0,
  GeneralError = 1,
  AuthError = 2,
}

export class CloudflareError extends Error {
  constructor(
    message: string,
    public exitCode: ExitCode = ExitCode.GeneralError,
    public details?: unknown
  ) {
    super(message);
    this.name = 'CloudflareError';
    Error.captureStackTrace(this, this.constructor);
  }
}

export class AuthenticationError extends CloudflareError {
  constructor(message: string = 'Authentication failed', details?: unknown) {
    super(message, ExitCode.AuthError, details);
    this.name = 'AuthenticationError';
  }
}

export class APIError extends CloudflareError {
  constructor(
    message: string,
    public statusCode?: number,
    details?: unknown
  ) {
    super(message, ExitCode.GeneralError, details);
    this.name = 'APIError';
  }
}

export function handleError(error: unknown): never {
  if (error instanceof CloudflareError) {
    console.error(`Error: ${error.message}`);
    if (error.details && process.env.DEBUG) {
      console.error('Details:', error.details);
    }
    process.exit(error.exitCode);
  }

  if (error instanceof Error) {
    console.error(`Error: ${error.message}`);
    if (process.env.DEBUG) {
      console.error(error.stack);
    }
    process.exit(ExitCode.GeneralError);
  }

  console.error('An unknown error occurred');
  process.exit(ExitCode.GeneralError);
}