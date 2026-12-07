import tb_contacts from './schemas/tb_contacts.ts'

export function serializeContact(contact: Record<string, any>) {
  const fields = (contact['fields'] as Record<string, unknown> | undefined) ?? {}
  return {
    contactId: contact['contactId'],
    igAccountId: contact['igAccountId'],
    igsid: contact['igsid'],
    name: contact['name'] || contact['username'] || 'Contato',
    username: contact['username'] || '',
    email: typeof fields['email'] === 'string' ? fields['email'] : '',
    tags: contact['tags'] ?? [],
    fields,
    source: contact['source'] ?? 'dm',
    lastInteraction: contact['lastInteractionAt'] ?? contact['createdAt'],
    firstSeenAt: contact['firstSeenAt'],
    optOut: Boolean(contact['optOutAt']),
    notes: contact['notes'] ?? null,
    version: contact['version'] ?? 1,
  }
}

export default class ContactsService {
  static async list(workspaceId: string, options: { q?: string; tag?: string; limit?: number; skip?: number }) {
    const filter: Record<string, unknown> = { workspaceId, deletedAt: null }
    if (options.q) {
      const escaped = options.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      filter['$or'] = [
        { name: { $regex: escaped, $options: 'i' } },
        { username: { $regex: escaped, $options: 'i' } },
      ]
    }
    if (options.tag) filter['tags'] = options.tag

    const limit = Math.min(Math.max(options.limit ?? 50, 1), 100)
    const skip = Math.max(options.skip ?? 0, 0)

    const [items, total] = await Promise.all([
      tb_contacts.find(filter).sort({ lastInteractionAt: -1 }).skip(skip).limit(limit).lean(),
      tb_contacts.countDocuments(filter),
    ])

    return { items: items.map((item) => serializeContact(item)), total, limit, skip }
  }

  static async get(workspaceId: string, contactId: string) {
    const contact = await tb_contacts.findOne({ workspaceId, contactId, deletedAt: null }).lean()
    if (!contact) throw new Error('Contato não encontrado.')
    return serializeContact(contact)
  }

  static async update(
    workspaceId: string,
    contactId: string,
    patch: { name?: string; notes?: string; tags?: string[]; fields?: Record<string, unknown>; optOut?: boolean },
  ) {
    const update: Record<string, unknown> = { $inc: { version: 1 } }
    const set: Record<string, unknown> = {}
    if (patch.name !== undefined) set['name'] = patch.name
    if (patch.notes !== undefined) set['notes'] = patch.notes
    if (patch.tags !== undefined) set['tags'] = patch.tags
    if (patch.fields !== undefined) set['fields'] = patch.fields
    if (patch.optOut !== undefined) {
      set['optOutAt'] = patch.optOut ? new Date() : null
      set['optOutReason'] = patch.optOut ? 'manual' : null
    }
    update['$set'] = set

    const contact = await tb_contacts.findOneAndUpdate(
      { workspaceId, contactId, deletedAt: null },
      update,
      { new: true },
    ).lean()
    if (!contact) throw new Error('Contato não encontrado.')
    return serializeContact(contact)
  }

  static async remove(workspaceId: string, contactId: string) {
    // Soft delete + anonimização imediata dos campos pessoais (LGPD).
    const result = await tb_contacts.findOneAndUpdate(
      { workspaceId, contactId, deletedAt: null },
      {
        $set: {
          name: null,
          username: null,
          fields: {},
          tags: [],
          notes: null,
          deletedAt: new Date(),
        },
      },
      { new: true },
    ).lean()
    if (!result) throw new Error('Contato não encontrado.')
    return { success: true, anonymizedAt: new Date() }
  }
}
