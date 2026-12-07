import { randomId } from './crypto.ts'
import tb_privateReplies from './schemas/tb_privateReplies.ts'

/**
 * Garante 1 private reply por comentário (RN-005), mesmo com retries ou
 * múltiplos fluxos concorrentes. Retorna null quando já foi enviada/está em envio.
 */
export async function claimPrivateReply(input: {
  workspaceId: string
  igAccountId: string
  commentId: string
  contactId: string
  flowRunId: string
}): Promise<string | null> {
  const existing = await tb_privateReplies.findOne({
    igAccountId: input.igAccountId,
    commentId: input.commentId,
  })

  if (existing) {
    if (existing.status === 'failed') {
      existing.status = 'sending'
      existing.error = null
      existing.flowRunId = input.flowRunId
      await existing.save()
      return existing.privateReplyId
    }
    return null
  }

  try {
    const claim = await tb_privateReplies.create({
      privateReplyId: randomId('pr'),
      workspaceId: input.workspaceId,
      igAccountId: input.igAccountId,
      commentId: input.commentId,
      contactId: input.contactId,
      flowRunId: input.flowRunId,
      status: 'sending',
    })
    return claim.privateReplyId
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return null
    throw error
  }
}

export async function completePrivateReply(privateReplyId: string, messageId: string): Promise<void> {
  await tb_privateReplies.updateOne(
    { privateReplyId },
    { $set: { status: 'sent', messageId, sentAt: new Date() } },
  )
}

export async function failPrivateReply(privateReplyId: string, error: unknown): Promise<void> {
  await tb_privateReplies.updateOne(
    { privateReplyId },
    { $set: { status: 'failed', error: error instanceof Error ? error.message : String(error) } },
  )
}
