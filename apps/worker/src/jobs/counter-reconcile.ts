import { reconcileRecentCounters, repairWallets } from '@aidream/db'
import pino from 'pino'

export interface CounterReconcileResult {
  readonly examined: number
  readonly corrected: number
}

export interface CounterReconcileDependencies {
  readonly reconcile: typeof reconcileRecentCounters
  /** 포인트 잔액을 장부의 합에 맞춘다. */
  readonly repairWallets: typeof repairWallets
  readonly warn: (
    fields: Readonly<Record<string, unknown>>,
    message: string,
  ) => void
}

export function counterReconcileJob(
  changedSince: Date,
  dependencies: CounterReconcileDependencies = {
    reconcile: reconcileRecentCounters,
    repairWallets,
    warn: (fields, message) => {
      pino().warn(fields, message)
    },
  },
): Promise<CounterReconcileResult> {
  return runCounterReconcile(changedSince, dependencies)
}

async function runCounterReconcile(
  changedSince: Date,
  dependencies: CounterReconcileDependencies,
): Promise<CounterReconcileResult> {
  const mismatches = await dependencies.reconcile(changedSince)
  for (const mismatch of mismatches) {
    dependencies.warn(
      { ...mismatch, metric: 'counter_reconcile_mismatch' },
      'counter mismatch corrected',
    )
  }
  const wallets = await dependencies.repairWallets()
  for (const wallet of wallets) {
    dependencies.warn(
      { ...wallet, metric: 'wallet_repair' },
      'wallet balance restored from the ledger',
    )
  }
  const corrected = mismatches.length + wallets.length
  return { examined: corrected, corrected }
}
