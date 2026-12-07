import type { Request, Response } from 'express'
import crypto from 'node:crypto'
import { dfConfig } from './config.ts'
import { verifyMetaSignature } from './crypto.ts'
import { enqueue } from './queue.ts'
import { processMetaPayload } from './webhookService.ts'

export default class MetaWebhook {
  static verify(req: Request, res: Response): void {
    const mode = req.query['hub.mode']
    const token = req.query['hub.verify_token']
    const challenge = req.query['hub.challenge']

    if (mode === 'subscribe' && token === dfConfig.verifyToken) {
      res.status(200).type('text/plain').send(String(challenge ?? ''))
      return
    }
    res.status(403).type('text/plain').send('Forbidden')
  }

  static handle(req: Request, res: Response): void {
    const signature = req.headers['x-hub-signature-256']
    const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from('')

    if (!verifyMetaSignature(raw, Array.isArray(signature) ? signature[0] : signature)) {
      res.status(401).json({ success: false, error: { code: 'INVALID_SIGNATURE', message: 'Assinatura inválida.' } })
      return
    }

    let payload: { object?: string; entry?: unknown[] }
    try {
      payload = JSON.parse(raw.toString('utf8')) as { object?: string; entry?: unknown[] }
    } catch {
      res.status(400).json({ success: false, error: { code: 'INVALID_JSON', message: 'Payload inválido.' } })
      return
    }

    // Responde imediatamente (RN-011).
    res.status(200).json({ received: true })

    const run = () =>
      processMetaPayload(payload as Parameters<typeof processMetaPayload>[0]).catch((error: unknown) => {
        console.error('[directflow:webhook] processing failed', error instanceof Error ? error.message : error)
      })

    if (dfConfig.inlineJobs) {
      setImmediate(run)
      return
    }

    const idempotencyKey = `webhook:${crypto.createHash('sha256').update(raw).digest('hex')}`
    enqueue({ type: 'process_webhook_event', payload: { payload }, idempotencyKey }).catch((error: unknown) => {
      console.error('[directflow:webhook] enqueue failed', error instanceof Error ? error.message : error)
    })
  }
}
