export type DataRejectionReason = 'validation' | 'authorization';

export type DataFailureReason = 'network' | 'unavailable' | 'unexpected';

export type DataError =
  | { kind: 'rejected'; reason: DataRejectionReason }
  | { kind: 'failure'; reason: DataFailureReason };

export type DataResult<T> =
  | { kind: 'success'; data: T }
  | { kind: 'empty' }
  | { kind: 'error'; error: DataError };
