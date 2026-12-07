const cron = require('node-cron');
const moment = require('moment-timezone');
const costService = require('../modules/costs/costs.service');

function scheduleCostsSync() {
  cron.schedule(
    '0 3 * * *',
    async () => {
      const yesterday = moment()
        .tz('America/Sao_Paulo')
        .subtract(1, 'day')
        .format('YYYY-MM-DD');
      const today = moment().tz('America/Sao_Paulo').format('YYYY-MM-DD');

      console.log(`[COSTS CRON] Iniciando sync: ${yesterday} → ${today}`);

      try {
        const data = await costService.fetchAndSyncAwsCosts(yesterday, today);
        console.log(
          `[COSTS CRON] Sync concluído: ${data.length} registros salvos`
        );
      } catch (error: any) {
        console.error(`[COSTS CRON] Erro no sync:`, error.message);
      }
    },
    {
      scheduled: true,
      timezone: 'America/Sao_Paulo',
    }
  );

  console.log('[COSTS CRON] Agendado: diário às 03:00 (Brasília)');
}

module.exports = { scheduleCostsSync };
