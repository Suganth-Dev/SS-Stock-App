export class RestoreInProgressError extends Error {
  constructor(message = 'Database operation blocked: Restore is in progress') {
    super(message);
    this.name = 'RestoreInProgressError';
  }
}

export type RestoreState = 'IDLE' | 'WAITING_TRANSACTIONS' | 'RESTORING' | 'READY' | 'FAILED';

let currentState: RestoreState = 'IDLE';
let activeTransactions = 0;
let transactionWaiters: (() => void)[] = [];

export function getRestoreState(): RestoreState {
  return currentState;
}

export function isRestoring(): boolean {
  return currentState === 'RESTORING' || currentState === 'WAITING_TRANSACTIONS';
}

export function assertNotInRestore(): void {
  if (isRestoring()) {
    throw new RestoreInProgressError();
  }
}

export function beginTrackedTransaction(): () => void {
  assertNotInRestore();
  activeTransactions++;
  let ended = false;
  return () => {
    if (!ended) {
      ended = true;
      activeTransactions = Math.max(0, activeTransactions - 1);
      if (activeTransactions === 0 && transactionWaiters.length > 0) {
        const waiters = transactionWaiters;
        transactionWaiters = [];
        waiters.forEach((w) => w());
      }
    }
  };
}

export async function acquireRestoreLock(timeoutMs = 5000): Promise<void> {
  if (currentState === 'RESTORING') {
    throw new Error('A database restore is already in progress.');
  }

  currentState = 'WAITING_TRANSACTIONS';

  if (activeTransactions > 0) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const waitPromise = new Promise<void>((resolve) => {
      transactionWaiters.push(resolve);
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error('Timed out waiting for active database transactions to complete before restore.'));
      }, timeoutMs);
    });

    try {
      await Promise.race([waitPromise, timeoutPromise]);
    } catch (err) {
      currentState = 'IDLE';
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  currentState = 'RESTORING';
}

export function releaseRestoreLock(finalState: 'READY' | 'FAILED' = 'READY'): void {
  currentState = 'IDLE';
  activeTransactions = 0;
  transactionWaiters = [];
}
