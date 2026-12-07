import cron from 'node-cron'
import tb_users from '../domain/schemas/tb_users.ts'
import UserRepository from '../modules/users/userRepository.ts'
import PlanRepository from '../modules/plans/planRepository.ts'
import StripeProvider from '../providers/stripe.ts'

const CANCELABLE_STATUSES = ['active', 'trialing', 'past_due', 'unpaid', 'incomplete']

export function startGiftExpirationCron() {
  cron.schedule(
    '0 2 * * *',
    async () => {
      console.log('[CRON GIFT] Iniciando verificação de gifts expirados...')

      try {
        const now = new Date()

        // Buscar todos os usuários com plano gift expirado
        const expiredGiftUsers = await tb_users.find({
          level: 'gift',
          giftExpiresAt: { $lte: now, $ne: null },
          deletedAt: null,
        }).lean()

        if (expiredGiftUsers.length === 0) {
          console.log('[CRON GIFT] Nenhum gift expirado encontrado.')
          return
        }

        console.log(`[CRON GIFT] Encontrados ${expiredGiftUsers.length} gifts expirados.`)

        // Buscar o plano "free" para obter o price ID
        const freePlan = await PlanRepository.getOneByName('free')
        const freePriceId = freePlan?.price?.[0]?.id ?? null

        if (!freePriceId) {
          console.error('[CRON GIFT] Plano "free" ou seu preço não encontrado no banco. Abortando.')
          return
        }

        let processedCount = 0
        let errorCount = 0

        for (const user of expiredGiftUsers) {
          try {
            // 1. Atualizar assinatura no Stripe (se existir)
            if (user.idStripePlan) {
              try {
                const subscription = await StripeProvider.subscriptions.retrieve(user.idStripePlan)
                const currentItemId = subscription.items.data[0]?.id

                if (currentItemId) {
                  const canUpdate = CANCELABLE_STATUSES.includes(subscription.status)

                  if (canUpdate) {
                    // Atualizar o item da subscription para o preço do plano free
                    const currentPriceId = subscription.items.data[0]?.price?.id
                    if (currentPriceId !== freePriceId) {
                      await StripeProvider.subscriptions.update(user.idStripePlan, {
                        items: [
                          {
                            id: currentItemId,
                            price: freePriceId,
                          },
                        ],
                        proration_behavior: 'none',
                      })
                      console.log(`[CRON GIFT] Stripe atualizado: user=${user.userId}, stripeSub=${user.idStripePlan}`)
                    }
                  } else {
                    // Assinatura não está em status cancelável — cancelar e criar nova com free
                    console.log(`[CRON GIFT] Assinatura ${user.idStripePlan} em status "${subscription.status}". Cancelando e criando nova...`)
                    await StripeProvider.subscriptions.update(user.idStripePlan, {
                      cancel_at_period_end: true,
                    })

                    // Criar nova subscription com plano free
                    if (user.idStripeClient) {
                      const newSubscription = await StripeProvider.subscriptions.create({
                        customer: user.idStripeClient,
                        items: [{ price: freePriceId }],
                        payment_behavior: 'default_incomplete',
                        payment_settings: { save_default_payment_method: 'on_subscription' },
                        expand: ['latest_invoice.payment_intent'],
                        metadata: { userId: user.userId },
                      })
                      console.log(`[CRON GIFT] Nova subscription criada: ${newSubscription.id}`)
                    }
                  }
                }
              } catch (stripeErr: any) {
                console.warn(`[CRON GIFT] Erro ao atualizar Stripe para user=${user.userId}: ${stripeErr.message}. Continuando com atualização do banco.`)
              }
            }

            // 2. Atualizar banco de dados: level → free, giftExpiresAt → null
            await UserRepository.updateById(user.userId, {
              level: 'free',
              giftExpiresAt: null,
            })

            processedCount++
            console.log(`[CRON GIFT] Plano alterado para free: user=${user.userId}`)
          } catch (err: any) {
            errorCount++
            console.error(`[CRON GIFT] Erro ao processar user=${user.userId}:`, err.message)
          }
        }

        console.log(`[CRON GIFT] Concluído: ${processedCount} processados, ${errorCount} erros.`)
      } catch (error: any) {
        console.error('[CRON GIFT] Erro geral no cron:', error.message)
      }
    },
    {
      timezone: 'America/Sao_Paulo',
    }
  )

  console.log('[CRON GIFT] Agendado: diário às 02:00 (Brasília)')
}
