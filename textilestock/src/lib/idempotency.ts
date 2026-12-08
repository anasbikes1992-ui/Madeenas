import { prisma } from '@/lib/db'

export class IdempotencyConflictError extends Error {
  constructor(message = 'Operation already in progress or key belongs to another actor') {
    super(message)
    this.name = 'IdempotencyConflictError'
  }
}

/**
 * Execute an operation idempotently backed by `IdempotencyRecord` in PostgreSQL.
 * If `key` is omitted/empty, runs `fn` directly without caching.
 */
export async function withDurableIdempotency<T>(
  scope: string,
  key: string | null | undefined,
  actorId: string,
  fn: () => Promise<T>
): Promise<{ result: T; replayed: boolean }> {
  const cleanKey = key?.trim()
  if (!cleanKey) {
    const result = await fn()
    return { result, replayed: false }
  }

  const existing = await prisma.idempotencyRecord.findUnique({
    where: { scope_key: { scope, key: cleanKey } },
  })

  if (existing) {
    if (existing.actorId !== actorId) {
      throw new IdempotencyConflictError('Idempotency key owned by another user')
    }
    if (existing.status === 'IN_FLIGHT') {
      throw new IdempotencyConflictError('Duplicate request already in flight')
    }
    if (existing.status === 'COMPLETED' && existing.responseJson) {
      return { result: JSON.parse(existing.responseJson) as T, replayed: true }
    }
    // FAILED: allow retry by resetting to IN_FLIGHT
    await prisma.idempotencyRecord.update({
      where: { id: existing.id },
      data: { status: 'IN_FLIGHT', responseJson: null },
    })
  } else {
    try {
      await prisma.idempotencyRecord.create({
        data: { scope, key: cleanKey, actorId, status: 'IN_FLIGHT' },
      })
    } catch {
      throw new IdempotencyConflictError('Concurrent duplicate request')
    }
  }

  try {
    const result = await fn()
    await prisma.idempotencyRecord.update({
      where: { scope_key: { scope, key: cleanKey } },
      data: { status: 'COMPLETED', responseJson: JSON.stringify(result) },
    })
    return { result, replayed: false }
  } catch (err) {
    await prisma.idempotencyRecord.update({
      where: { scope_key: { scope, key: cleanKey } },
      data: { status: 'FAILED' },
    }).catch(() => undefined)
    throw err
  }
}
