import { ErrorHandler, Injectable } from '@angular/core';

export type ApplicationErrorSource =
  | 'angular'
  | 'bootstrap'
  | 'unhandled-rejection'
  | 'window-error';

interface ApplicationErrorLog {
  timestamp: string;
  source: ApplicationErrorSource;
  errorType: string;
  location?: string;
}

const reportedErrors = new WeakSet<object>();
const knownErrorNames = new Set([
  'AggregateError',
  'Error',
  'EvalError',
  'HttpErrorResponse',
  'RangeError',
  'ReferenceError',
  'SyntaxError',
  'TypeError',
  'URIError'
]);

function isObjectLike(value: unknown): value is object {
  return (typeof value === 'object' && value !== null) || typeof value === 'function';
}

function getErrorType(error: unknown): string {
  if (error instanceof Error) {
    return knownErrorNames.has(error.name) ? error.name : 'Error';
  }

  if (typeof error === 'object' && error !== null) {
    return 'NonErrorObject';
  }

  return `NonErrorValue:${typeof error}`;
}

export function formatApplicationErrorLocation(
  resource: string,
  line: number,
  column: number
): string | undefined {
  if (!/^(?:https?:\/\/|file:\/\/|\/)/.test(resource)) {
    return undefined;
  }

  const path = resource.split(/[?#]/, 1)[0];
  const fileName = path.split('/').pop();

  if (!fileName || !/^[A-Za-z0-9._-]{1,120}$/.test(fileName)) {
    return undefined;
  }

  return `${fileName}:${line}:${column}`;
}

function getErrorLocation(error: unknown): string | undefined {
  if (!(error instanceof Error) || typeof error.stack !== 'string') {
    return undefined;
  }

  for (const frame of error.stack.split(/\r?\n/)) {
    const match = frame.match(/((?:https?:\/\/|file:\/\/|\/)[^\s)]+):(\d+):(\d+)\)?$/);

    if (match) {
      return formatApplicationErrorLocation(match[1], Number(match[2]), Number(match[3]));
    }
  }

  return undefined;
}

export function reportApplicationError(
  error: unknown,
  source: ApplicationErrorSource,
  fallbackLocation?: string
): void {
  if (isObjectLike(error)) {
    if (reportedErrors.has(error)) {
      return;
    }

    reportedErrors.add(error);
  }

  const log: ApplicationErrorLog = {
    timestamp: new Date().toISOString(),
    source,
    errorType: getErrorType(error)
  };
  const location = fallbackLocation ?? getErrorLocation(error);

  if (location) {
    log.location = location;
  }

  console.error('[Kromly] Unhandled application error', log);
  // TEMPORAL (diagnóstico): mensaje y pila completos. Retirar cuando ya no haga falta.
  if (error instanceof Error) {
    console.error('[Kromly][debug] message:', error.message);
    console.error('[Kromly][debug] stack:', error.stack);
  } else {
    console.error('[Kromly][debug] non-Error value:', error);
  }
}

@Injectable()
export class ApplicationErrorHandler extends ErrorHandler {
  // Expected business outcomes are returned as data, not sent to this exception handler.
  override handleError(error: unknown): void {
    reportApplicationError(error, 'angular');
  }
}
