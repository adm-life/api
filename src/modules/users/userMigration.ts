import tb_users from '../../domain/schemas/tb_users.ts'

let migrationDone = false

/**
 * Migração idempotente do antigo `role` para o campo `type` (admin|user).
 * - O `type` passa a ser a fonte de verdade.
 * - O campo legado `role` é removido do documento.
 */
export async function migrateUserTypes(): Promise<void> {
  if (migrationDone) return
  migrationDone = true

  const users = await tb_users.collection.find({}).toArray()
  for (const user of users) {
    const legacy = String(user['role'] ?? '').toLowerCase()
    const type = user['type'] === 'admin' ? 'admin' : user['type'] === 'user' ? 'user' : legacy === 'admin' ? 'admin' : 'user'

    const patch: Record<string, unknown> = {}
    if (user['type'] !== type) patch['type'] = type
    if ('role' in user) patch['role'] = ''
    if (Object.keys(patch).length === 0) continue

    const update: Record<string, unknown> = {}
    if (patch['type']) update['$set'] = { type: patch['type'] }
    if (patch['role'] === '') update['$unset'] = { role: '' }

    await tb_users.collection.updateOne({ id: user['id'] }, update)
  }
}
