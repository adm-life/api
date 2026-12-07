import type { Request, Response } from 'express'
import StripeProvider from '../../providers/stripe.ts'
import PlansService from '../plans/planService.ts'

import type { IPlanCreate } from '../../types/plan.ts'

export default class SyncController {
  static async checkPlans(req: Request, res: Response) {
    try {
      const userId = req.auth?.sub
      if (!userId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' })
      }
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
        //creteUpdatePlan
        const data: IPlanCreate = {
          name: product.name,
          active: product.active,
          IdStripeProduct: productId,
          IdStripePrice: price.id,
          price: planosAgrupados[productId].moedas_disponiveis as any,
          description: product.description || ''
        }
        await PlansService.create(data);
        //

      }
      console.log(planosAgrupados);
      return res.status(201).json({ success: true, data: planosAgrupados })
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message })
    }
  }
}










