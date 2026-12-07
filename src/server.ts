import './config/env.js';
import express from 'express';
import type { Request, Response } from 'express';
import http from 'http';
import cors from 'cors';
import fileUpload from 'express-fileupload';
import path from 'path';
import { fileURLToPath } from 'url';
import { corsOriginCallback } from './config/cors.ts';

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

import { connectDB } from './providers/mongoose.ts';
import SocketServer from './providers/socket.ts';
import defaultRouter from "./defaultRouter.ts"
import { startGiftExpirationCron } from './helpers/cronGiftExpiration.ts'
import { startRecurringTransactionsCron } from './helpers/cronRecurringTransactions.ts'
import { startFlowWorker } from './modules/directflow/worker.ts'

const PORT = process.env['PORT'] || 3333;

const app = express();

// CORS restrito às origens dos frontends (web/app). Apps nativos não enviam
// Origin e não são afetados. Ver src/config/cors.ts para a allowlist.
app.use(cors({ origin: corsOriginCallback }));
app.use(fileUpload());

//WEBHOOK - deve vir ANTES do express.raw() para manter o body como Buffer
import WebhookStripe from "./webhooks/stripe.ts"
app.post('/api/v1/webhookstripe',
  express.raw({ type: 'application/json' }),
  WebhookStripe.init)

// DirectFlow — webhooks da Meta (corpo bruto para validar X-Hub-Signature-256)
import MetaWebhook from './modules/directflow/webhookHandler.ts'
import directflowRouter from './modules/directflow/router.ts'
app.get('/webhooks/meta/instagram', MetaWebhook.verify)
app.post('/webhooks/meta/instagram',
  express.raw({ type: 'application/json' }),
  MetaWebhook.handle)

app.use(express.json());

app.use('/api/v1/df', directflowRouter)

// Servir arquivo de teste
app.get('/test-chat', (_req: Request, res: Response) => {
  res.sendFile(path.join(__dirname, '..', 'test-chat.html'));
});

app.use('/api/v1', defaultRouter);

app.use('/api/v1/healt', ((_req: Request, res: Response) => {
  console.log("Server funcionando normalmente")
  return res.status(200).json({ msg: "Server funcionando normalmente" });
}));

const server = http.createServer(app);
new SocketServer(server);

connectDB().then(() => {
  startGiftExpirationCron()
  startRecurringTransactionsCron()
  startFlowWorker()
  server.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`💬 Teste chat: http://localhost:${PORT}/test-chat`);
  });
});

export default app