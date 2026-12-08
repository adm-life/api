import tb_plans from '../../domain/schemas/tb_plans.ts'
import tb_products from '../../domain/schemas/tb_products.ts'

/**
 * Catálogo inicial do Kalisto. Só roda quando as coleções estão vazias,
 * então nada é sobrescrito depois que a curadoria edita os itens.
 */
export async function ensureCatalogSeed(): Promise<void> {
  const [planCount, productCount] = await Promise.all([
    tb_plans.countDocuments(),
    tb_products.countDocuments(),
  ])

  if (planCount === 0) {
    await tb_plans.insertMany([
      {
        code: 'free',
        name: 'Free',
        tagline: 'O essencial para organizar a vida financeira.',
        priceMonthly: 0,
        features: [
          'Lançamentos e categorias ilimitados',
          'Orçamentos com alertas de 80% e 100%',
          'Metas, projetos e biblioteca',
          'Simuladores e projeções',
        ],
        highlight: false,
        position: 0,
        active: true,
      },
      {
        code: 'plus',
        name: 'Plus',
        tagline: 'Para quem quer acompanhar de perto a evolução.',
        priceMonthly: 29.9,
        features: [
          'Tudo do Free',
          'Projeções com cenários salvos',
          'Importação de extratos ilimitada',
          'Suporte prioritário por e-mail',
        ],
        highlight: true,
        position: 1,
        active: true,
      },
      {
        code: 'pro',
        name: 'Pro',
        tagline: 'Acompanhamento e curadoria personalizada.',
        priceMonthly: 59.9,
        features: [
          'Tudo do Plus',
          'Encontro trimestral de acompanhamento',
          'Curadoria de conteúdos por objetivo',
          'Condições especiais em consultorias',
        ],
        highlight: false,
        position: 2,
        active: true,
      },
    ])
  }

  if (productCount === 0) {
    await tb_products.insertMany([
      {
        slug: 'organizacao-financeira-do-zero',
        type: 'course',
        title: 'Organização financeira do zero',
        summary: 'Um método simples para sair do vermelho e montar seu primeiro orçamento.',
        description:
          'Curso gravado em 6 módulos curtos: diagnóstico, orçamento 50-30-20, dívidas, reserva de emergência, metas e rotina de revisão mensal.',
        price: 197,
        compareAtPrice: 297,
        durationLabel: '4 horas de vídeo',
        formatLabel: 'Online, acesso por 12 meses',
        includes: ['6 módulos em vídeo', 'Planilha de orçamento', 'Checklist de dívidas', 'Certificado'],
        accessUrl: null,
        featured: true,
        active: true,
        position: 0,
      },
      {
        slug: 'orientacao-financeira-individual',
        type: 'orientation',
        title: 'Orientação financeira individual',
        summary: 'Uma conversa de 60 minutos para destravar um ponto específico.',
        description:
          'Sessão individual por videochamada para revisar orçamento, dívidas ou decisões de compra. Você recebe um resumo com próximos passos.',
        price: 297,
        compareAtPrice: null,
        durationLabel: '60 minutos',
        formatLabel: 'Videochamada ao vivo',
        includes: ['Sessão de 60 min', 'Resumo com próximos passos', 'Gravação da chamada'],
        accessUrl: null,
        featured: true,
        active: true,
        position: 1,
      },
      {
        slug: 'acompanhamento-mensal',
        type: 'mentorship',
        title: 'Acompanhamento mensal (3 meses)',
        summary: 'Encontros mensais e suporte no WhatsApp para manter o ritmo.',
        description:
          'Três encontros de 45 minutos, um por mês, com metas entre as sessões e canal direto para dúvidas durante o período.',
        price: 897,
        compareAtPrice: 1_197,
        durationLabel: '3 meses',
        formatLabel: 'Online + suporte por mensagem',
        includes: ['3 encontros mensais', 'Metas entre sessões', 'Suporte por mensagem', 'Revisão de orçamento'],
        accessUrl: null,
        featured: false,
        active: true,
        position: 2,
      },
      {
        slug: 'consultoria-de-investimentos',
        type: 'consulting',
        title: 'Consultoria de investimentos',
        summary: 'Diagnóstico de carteira e plano de alocação alinhado aos seus objetivos.',
        description:
          'Análise da carteira atual, conversa sobre perfil de risco e entrega de um plano de alocação por escrito, sem recomendação de produtos específicos.',
        price: 1_200,
        compareAtPrice: null,
        durationLabel: '2 encontros',
        formatLabel: 'Online + relatório',
        includes: ['Diagnóstico da carteira', 'Plano de alocação', '2 encontros de 60 min', 'Relatório em PDF'],
        accessUrl: null,
        featured: false,
        active: true,
        position: 3,
      },
    ])
  }
}
