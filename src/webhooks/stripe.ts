import type { Request, Response } from 'express';
import Stripe from 'stripe';
import StripeProvider from "../providers/stripe.js"
import PlanRepository from "../modules/plans/planRepository.js"
import UserRepository from "../modules/users/userRepository.js"
import EmailService from "../modules/emails/emailService.js"
import type { IPlanPrice } from "../types/plan.js"

const PAYMENT_SUCCESSFUL_STATUSES = ['Successful', 'active', 'trialing']

function isPaymentSuccessful(paymentStatus: string): boolean {
  return PAYMENT_SUCCESSFUL_STATUSES.includes(paymentStatus)
}

export default class WebhookController {
  static async syncPlansFromStripe(): Promise<{ synced: number; deleted: number }> {
    try {
      let allProducts: Stripe.Product[] = []
      let hasMore = true
      let startingAfter: string | undefined = undefined

      while (hasMore) {
        const response: Stripe.ApiList<Stripe.Product> = await StripeProvider.products.list({
          limit: 100,
          active: true,
          ...(startingAfter && { starting_after: startingAfter }),
        })
        allProducts = allProducts.concat(response.data)
        hasMore = response.has_more ?? false
        const lastItem = response.data[response.data.length - 1]
        if (lastItem) {
          startingAfter = lastItem.id
        } else {
          hasMore = false
        }
      }

      const stripeProductIds: string[] = []

      for (const product of allProducts) {
        stripeProductIds.push(product.id)

        let allPrices: Stripe.Price[] = []
        let hasMorePrices = true
        let priceStartingAfter: string | undefined = undefined

        while (hasMorePrices) {
          const priceResponse: Stripe.ApiList<Stripe.Price> = await StripeProvider.prices.list({
            product: product.id,
            active: true,
            limit: 100,
            ...(priceStartingAfter && { starting_after: priceStartingAfter }),
          })
          allPrices = allPrices.concat(priceResponse.data)
          hasMorePrices = priceResponse.has_more ?? false
          const lastPriceItem = priceResponse.data[priceResponse.data.length - 1]
          if (lastPriceItem) {
            priceStartingAfter = lastPriceItem.id
          } else {
            hasMorePrices = false
          }
        }

        if (allPrices.length === 0) continue

        const pricesData: IPlanPrice[] = allPrices.map((price) => ({
          id: price.id,
          unit_amount: price.unit_amount,
          currency: price.currency,
          recurring: price.recurring ? {
            interval: price.recurring.interval,
            interval_count: price.recurring.interval_count,
          } : null,
        }))

        const defaultPrice = allPrices.find((p) => p.id === product.default_price) || allPrices[0]

        if (!defaultPrice) continue

        const existingPlan = await PlanRepository.getOneByStripeProduct(product.id)

        const planData = {
          name: product.name.toLowerCase().replace(/\s+/g, '-'),
          nickname: product.metadata?.['nickname'] || null,
          active: product.active,
          description: product.description || null,
          price: pricesData,
          IdStripeProduct: product.id,
          IdStripePrice: defaultPrice.id,
        }

        if (existingPlan) {
          await PlanRepository.update(product.id, planData)
          console.log(`[Webhook Stripe] Plano atualizado: ${product.name} (${product.id}) - ${pricesData.length} moeda(s)`)
        } else {
          await PlanRepository.create(planData)
          console.log(`[Webhook Stripe] Plano criado: ${product.name} (${product.id}) - ${pricesData.length} moeda(s)`)
        }
      }

      const allPlans = await PlanRepository.findAllWithoutPagination()
      const plansToDelete = allPlans.filter(
        (plan) => plan.IdStripeProduct && !stripeProductIds.includes(plan.IdStripeProduct)
      )

      let deletedCount = 0
      for (const plan of plansToDelete) {
        if (plan.IdStripeProduct) {
          await PlanRepository.delete(plan.IdStripeProduct)
          console.log(`[Webhook Stripe] Plano removido: ${plan.name} (${plan.IdStripeProduct})`)
          deletedCount++
        }
      }

      return { synced: stripeProductIds.length, deleted: deletedCount }
    } catch (error) {
      console.error('[Webhook Stripe] Erro ao sincronizar planos:', error)
      throw error
    }
  }

  static async init(req: Request, res: Response): Promise<void> {
    const sig = req.headers['stripe-signature'] as string;
    const endpointSecret = process.env['STRIPE_WEBHOOK_SECRET'] as string;
    let event;
    try {
      event = await StripeProvider.webhooks.constructEvent(
        req.body,
        sig,
        endpointSecret,
      );
    } catch (err: any) {
      console.error(`[Webhook Error]: ${err.message}`);
      res.status(400).send(`Webhook Error: ${err.message}`);
      return;
    }
    const sessionObject = event?.data?.object || {};

    if (event) {
      console.log("[Webhook Stripe] Evento recebido:", event.type)
    }

    if (event?.type === 'account.updated') {
      try {
        const stripeAccount = sessionObject as Stripe.Account;
        const idStripeAccount = stripeAccount.id;
        console.log(`[Webhook Connect] Processando atualização da conta: ${idStripeAccount}`);
        res.status(200).json({ success: true, message: 'Status Connect processado' });
        return;
      } catch (err: any) {
        console.error("Erro crítico processando webhook account.updated:", err.message);
        res.status(200).json({ success: false, internal_error: err.message });
        return;
      }
    }

    if (event?.type === 'customer.created') {
      try {
        const customer = sessionObject as Stripe.Customer;
        console.log(`[Webhook Stripe] Cliente criado: ${customer.id} | Email: ${customer.email} | Nome: ${customer.name}`);
        res.status(200).json({ success: true, message: 'Evento customer.created processado' });
        return;
      } catch (err: any) {
        console.error("Erro crítico processando webhook customer.created:", err.message);
        res.status(200).json({ success: false, internal_error: err.message });
        return;
      }
    }

    // ==================== EVENTOS DE PAGAMENTO ====================

    if (event?.type === 'invoice.payment_succeeded') {
      try {
        const invoice = sessionObject as Stripe.Invoice;
        const customerId = invoice.customer as string;
        let subscriptionId = invoice.subscription as string | null;

        console.log(`[Webhook Stripe] Pagamento aprovado: Invoice ${invoice.id} | Customer: ${customerId}`);

        const user = await UserRepository.getOneByStripeClientId(customerId);
        if (!user) {
          console.log(`[Webhook Stripe] Cliente ${customerId} não encontrado no banco de dados.`);
          res.status(200).json({ success: true, message: 'Evento invoice.payment_succeeded processado (cliente não encontrado)' });
          return;
        }

        // Se não veio subscriptionId no invoice, buscar a assinatura ativa do cliente
        if (!subscriptionId) {
          console.log(`[Webhook Stripe] Invoice ${invoice.id} sem subscriptionId. Buscando assinatura ativa do cliente...`);
          const subscriptions = await StripeProvider.subscriptions.list({
            customer: customerId,
            status: 'active',
            limit: 1,
          });

          const firstSubscription = subscriptions.data[0];
          if (firstSubscription) {
            subscriptionId = firstSubscription.id;
            console.log(`[Webhook Stripe] Assinatura encontrada: ${subscriptionId}`);
          } else {
            console.log(`[Webhook Stripe] Nenhuma assinatura ativa encontrada para o cliente ${customerId}.`);
            res.status(200).json({ success: true, message: 'Evento invoice.payment_succeeded sem assinatura vinculada' });
            return;
          }


        }

        if (user) {
          const subscription = await StripeProvider.subscriptions.retrieve(subscriptionId);
          const subscriptionItem = subscription.items.data[0];
          const stripeProductId = subscriptionItem?.price?.product as string | undefined;
          const localPlan = stripeProductId ? await PlanRepository.getOneByStripeProduct(stripeProductId) : null;
          const planName = localPlan?.name || 'free';

          // Verificar se o plano local está sincronizado com a Stripe
          const needsUpdate: Record<string, any> = {};

          if (user.idStripePlan !== subscriptionId) {
            needsUpdate['idStripePlan'] = subscriptionId;
            console.log(`[Webhook Stripe] Atualizando idStripePlan: ${user.idStripePlan} → ${subscriptionId}`);
          }

          if (user.level !== planName) {
            needsUpdate['level'] = planName;
            console.log(`[Webhook Stripe] Atualizando level: ${user.level} → ${planName}`);
          }

          if (user.paymentStatus !== 'Successful') {
            needsUpdate['paymentStatus'] = 'Successful';
          }

          if (subscription.current_period_end) {
            needsUpdate['currentPeriodEnd'] = new Date(subscription.current_period_end * 1000);
          }

          // Aplicar atualizações se houver mudanças
          if (Object.keys(needsUpdate).length > 0) {
            await UserRepository.updateById(user.userId, needsUpdate);
            console.log(`[Webhook Stripe] Dados do usuário atualizados:`, needsUpdate);
          }

          await EmailService.sendTemplated({
            to: user.email,
            templateKey: 'assinatura-cartao/pagamento-aprovado',
            variables: {
              nome: `${user.name} ${user.lastName}`,
              plano_atual: planName,
              data_vencimento: new Date(invoice.period_end * 1000).toLocaleDateString('pt-BR'),
              link_acesso: 'https://www.ivion.com.br',
            },
          });

          console.log(`[Webhook Stripe] Email de pagamento enviado para: ${user.email}`);
        }

        res.status(200).json({ success: true, message: 'Evento invoice.payment_succeeded processado' });
        return;
      } catch (err: any) {
        console.error("Erro processando webhook invoice.payment_succeeded:", err.message);
        res.status(200).json({ success: false, internal_error: err.message });
        return;
      }
    }

    if (event?.type === 'invoice.payment_failed') {
      try {
        const invoice = sessionObject as Stripe.Invoice;
        const customerId = invoice.customer as string;

        console.log(`[Webhook Stripe] Pagamento falhou: Invoice ${invoice.id} | Customer: ${customerId}`);

        const user = await UserRepository.getOneByStripeClientId(customerId);
        if (user) {
          const nextAttempt = invoice.next_payment_attempt
            ? new Date(invoice.next_payment_attempt * 1000).toLocaleDateString('pt-BR')
            : 'Não agendada';

          await EmailService.sendTemplated({
            to: user.email,
            templateKey: 'assinatura-cartao/cartao-recusado',
            variables: {
              nome: `${user.name} ${user.lastName}`,
              link_atualizar_cartao: 'https://www.ivion.com.br/assinatura',
              data_nova_tentativa: nextAttempt,
            },
          });

          await UserRepository.updateById(user.userId, {
            paymentStatus: 'past_due',
            level: 'free',
          });
          console.log(`[Webhook Stripe] Email de falha enviado para: ${user.email} | Status: past_due | Level: free`);
        }

        res.status(200).json({ success: true, message: 'Evento invoice.payment_failed processado' });
        return;
      } catch (err: any) {
        console.error("Erro processando webhook invoice.payment_failed:", err.message);
        res.status(200).json({ success: false, internal_error: err.message });
        return;
      }
    }

    if (event?.type === 'customer.subscription.updated') {
      try {
        const subscription = sessionObject as Stripe.Subscription;
        const customerId = subscription.customer as string;

        console.log(`[Webhook Stripe] Assinatura atualizada: ${subscription.id} | Customer: ${customerId}`);

        const user = await UserRepository.getOneByStripeClientId(customerId);
        if (user) {
          const stripeProductId = subscription.items.data[0]?.price?.product as string | undefined;
          console.log(`[Webhook Stripe] Stripe Product ID: ${stripeProductId}`);
          const localPlan = stripeProductId ? await PlanRepository.getOneByStripeProduct(stripeProductId) : null;
          console.log(`[Webhook Stripe] Plano local encontrado: ${localPlan?.name || 'null'}`);
          
          const paymentSuccessful = isPaymentSuccessful(subscription.status)
          const planName = paymentSuccessful ? (localPlan?.name || 'free') : 'free'
          const previousLevel = user.level

          const updateData: Record<string, any> = {
            idStripePlan: subscription.id,
            paymentStatus: subscription.status as any,
            currentPeriodEnd: new Date(subscription.current_period_end * 1000),
          }

          if (paymentSuccessful) {
            updateData['level'] = planName
          } else {
            updateData['level'] = 'free'
            console.log(`[Webhook Stripe] Status de pagamento não é bem-sucedido (${subscription.status}). Level definido como 'free'.`);
          }

          await UserRepository.updateById(user.userId, updateData);
          console.log(`[Webhook Stripe] Dados atualizados:`, updateData);

          // C) Email de mudança de plano (upgrade/downgrade) quando o level efetivamente mudou
          if (previousLevel !== updateData['level']) {
            await EmailService.sendTemplated({
              to: user.email,
              templateKey: 'assinatura-cartao/plano-alterado',
              variables: {
                nome: `${user.name} ${user.lastName}`,
                plano_anterior: previousLevel,
                plano_atual: updateData['level'],
                data_vencimento: new Date(subscription.current_period_end * 1000).toLocaleDateString('pt-BR'),
                link_acesso: 'https://www.ivion.com.br',
              },
            }).catch(() => undefined);
            console.log(`[Webhook Stripe] Email de mudança de plano enviado para: ${user.email} (${previousLevel} → ${updateData['level']})`);
          }
        }

        res.status(200).json({ success: true, message: 'Evento customer.subscription.updated processado' });
        return;
      } catch (err: any) {
        console.error("Erro processando webhook customer.subscription.updated:", err.message);
        res.status(200).json({ success: false, internal_error: err.message });
        return;
      }
    }

    if (event?.type === 'customer.subscription.deleted') {
      try {
        const subscription = sessionObject as Stripe.Subscription;
        const customerId = subscription.customer as string;

        console.log(`[Webhook Stripe] Assinatura cancelada: ${subscription.id} | Customer: ${customerId}`);

        const user = await UserRepository.getOneByStripeClientId(customerId);
        if (user) {
          await EmailService.sendTemplated({
            to: user.email,
            templateKey: 'upgrade-downgrade-cancelamento/cancelamento-confirmado',
            variables: {
              nome: `${user.name} ${user.lastName}`,
              data_fim_acesso: new Date(subscription.current_period_end * 1000).toLocaleDateString('pt-BR'),
              link_reativar: 'https://www.ivion.com.br/planos',
            },
          });

          await UserRepository.updateById(user.userId, {
            level: 'free',
            paymentStatus: 'canceled',
          });
          console.log(`[Webhook Stripe] Email de cancelamento enviado para: ${user.email}`);
        }

        res.status(200).json({ success: true, message: 'Evento customer.subscription.deleted processado' });
        return;
      } catch (err: any) {
        console.error("Erro processando webhook customer.subscription.deleted:", err.message);
        res.status(200).json({ success: false, internal_error: err.message });
        return;
      }
    }

    const productEvents = [
      'product.created',
      'product.updated',
      'product.deleted',
    ]

    const priceEvents = [
      'price.created',
      'price.updated',
      'price.deleted',
    ]

    if (productEvents.includes(event?.type as string) || priceEvents.includes(event?.type as string)) {
      try {
        console.log(`[Webhook Stripe] Sincronizando planos devido ao evento: ${event?.type}`);
        const result = await WebhookController.syncPlansFromStripe();
        console.log(`[Webhook Stripe] Planos sincronizados: ${result.synced} criados/atualizados, ${result.deleted} removidos`);
        res.status(200).json({
          success: true,
          message: 'Planos sincronizados com sucesso',
          synced: result.synced,
          deleted: result.deleted,
        });
        return;
      } catch (err: any) {
        console.error("Erro crítico processando sincronização de planos:", err.message);
        res.status(200).json({ success: false, internal_error: err.message });
        return;
      }
    }

    res.status(200).json({ success: true, message: 'Evento ignorado' });
  }
};
