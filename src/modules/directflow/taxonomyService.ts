import tb_tags from './schemas/tb_tags.ts'
import tb_customFields from './schemas/tb_customFields.ts'
import tb_contacts from './schemas/tb_contacts.ts'

type FieldType = 'text' | 'number' | 'date' | 'boolean' | 'select'

function slugify(value: string): string {
  return (
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50) || 'tag'
  )
}

export default class TaxonomyService {
  static async listTags(workspaceId: string) {
    const [tags, counts] = await Promise.all([
      tb_tags.find({ workspaceId }).sort({ name: 1 }).lean(),
      tb_contacts.aggregate<{ _id: string; count: number }>([
        { $match: { workspaceId, deletedAt: null } },
        { $unwind: '$tags' },
        { $group: { _id: '$tags', count: { $sum: 1 } } },
      ]),
    ])
    const byName = new Map(counts.map((item) => [item._id, item.count]))
    return tags.map((tag) => ({
      tagId: tag.tagId,
      name: tag.name,
      slug: tag.slug,
      color: tag.color,
      description: tag.description,
      count: byName.get(tag.name) ?? 0,
    }))
  }

  static async createTag(workspaceId: string, userId: string, input: { name: string; color?: string }) {
    const name = input.name.trim()
    if (!name) throw new Error('Informe o nome da etiqueta.')
    const slug = slugify(name)
    const existing = await tb_tags.findOne({ workspaceId, slug }).lean()
    if (existing) throw new Error('Já existe uma etiqueta com esse nome.')
    const tag = await tb_tags.create({
      workspaceId,
      name,
      slug,
      color: input.color || '#0e7c66',
      createdByUserId: userId,
    })
    return { tagId: tag.tagId, name: tag.name, slug: tag.slug, color: tag.color, count: 0 }
  }

  static async deleteTag(workspaceId: string, tagId: string) {
    const tag = await tb_tags.findOneAndDelete({ workspaceId, tagId }).lean()
    if (!tag) throw new Error('Etiqueta não encontrada.')
    await tb_contacts.updateMany({ workspaceId }, { $pull: { tags: tag.name } })
    return { success: true }
  }

  static async listFields(workspaceId: string) {
    return tb_customFields.find({ workspaceId }).sort({ position: 1, label: 1 }).lean()
  }

  static async createField(
    workspaceId: string,
    input: { key: string; label: string; type?: FieldType; options?: string[]; required?: boolean },
  ) {
    const key = slugify(input.key || input.label)
    if (!key) throw new Error('Informe a chave do campo.')
    const existing = await tb_customFields.findOne({ workspaceId, key }).lean()
    if (existing) throw new Error('Já existe um campo com essa chave.')
    const field = await tb_customFields.create({
      workspaceId,
      key,
      label: input.label || key,
      type: input.type ?? 'text',
      options: input.options ?? [],
      required: Boolean(input.required),
    })
    return field.toObject() as unknown as Record<string, any>
  }

  static async updateField(
    workspaceId: string,
    fieldId: string,
    input: { label?: string; options?: string[]; required?: boolean },
  ) {
    const field = await tb_customFields.findOne({ workspaceId, fieldId })
    if (!field) throw new Error('Campo não encontrado.')
    if (field.system) throw new Error('Campos do sistema não podem ser editados.')
    if (input.label !== undefined) field.label = input.label
    if (input.options !== undefined) field.options = input.options
    if (input.required !== undefined) field.required = input.required
    await field.save()
    return field.toObject() as unknown as Record<string, any>
  }

  static async deleteField(workspaceId: string, fieldId: string) {
    const field = await tb_customFields.findOne({ workspaceId, fieldId })
    if (!field) throw new Error('Campo não encontrado.')
    if (field.system) throw new Error('Campos do sistema não podem ser excluídos.')
    await field.deleteOne()
    await tb_contacts.updateMany({ workspaceId }, { $unset: { [`fields.${field.key}`]: '' } })
    return { success: true }
  }
}
