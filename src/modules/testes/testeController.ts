import type { Request, Response } from 'express'
import StripeProvider from '../../providers/stripe.ts'
import EmailService from '../emails/emailService.ts'

export default class TesteController {
  static async checkPlans(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }

      // const planList = (await StripeProvider.plans.list({ active: true })).data
      // const plasFiltereds = planList.map((plan: any) => {
      //   console.log("\n\n", plan)
      // })

      // 1. Busque por 'prices' em vez de 'plans'
      // 2. Use 'expand' para trazer os dados do Produto (nome, descrição) junto
      const priceList = await StripeProvider.prices.list({
        active: true,
        expand: ['data.product'] // Isso inclui o objeto 'product' dentro de cada price
      });

      // Opcional: Agrupar os preços por Produto para visualizar as variações de moeda
      const planosAgrupados: Record<string, {
        product_id: string;
        product_name: string;
        moedas_disponiveis: Array<{
          price_id: string;
          moeda: string;
          valor: number;
          intervalo: string;
        }>;
      }> = {};

      for (const price of priceList.data) {
        const product = price.product;
        if (typeof product === 'string' || !('id' in product) || !('name' in product)) continue;

        const productId = product.id;
        const productName = product.name;

        if (!planosAgrupados[productId]) {
          planosAgrupados[productId] = {
            product_id: productId,
            product_name: productName,
            moedas_disponiveis: []
          };
        }
        // Adiciona a variação de moeda deste produto
        planosAgrupados[productId].moedas_disponiveis.push({
          price_id: price.id,
          moeda: price.currency.toUpperCase(),
          valor: (price.unit_amount ?? 0) / 100, // unit_amount vem em centavos
          intervalo: price.recurring?.interval || 'one_time'
        });
      }
      console.log(planosAgrupados);
      return res.status(201).json({ success: true, data: planosAgrupados })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }

  static async testEmail(req: Request, res: Response) {
    try {
      const { to, templateKey } = req.body as { to: string; templateKey?: string }

      if (!to) {
        return res.status(400).json({ success: false, message: 'to is required' })
      }

      const key = templateKey || 'acesso/boas-vindas'

      const result = await EmailService.sendTemplated({
        to,
        templateKey: key,
        variables: {
          nome: 'Teste Usuário',
          email: to,
          code: 'ABC234',
          data_alteracao: new Date().toLocaleString('pt-BR'),
          plano_atual: 'basic',
          plano_anterior: 'free',
          data_vencimento: '31/12/2026',
          data_nova_tentativa: '05/01/2027',
          data_fim_acesso: '31/12/2026',
          link_acesso: 'https://www.ivion.com.br',
          link_atualizar_cartao: 'https://www.ivion.com.br/planos',
          link_reativar: 'https://www.ivion.com.br/planos',
          link_cadastro: 'https://www.ivion.com.br/register',
        },
      })

      return res.status(result.success ? 200 : 400).json(result)
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }
}










