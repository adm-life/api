import { test, after } from 'node:test';
import assert from 'node:assert/strict';

import LidService from '../src/modules/lids/lidService.ts';
import LidRepository from '../src/modules/lids/lidRepository.ts';
import LidController from '../src/modules/lids/lidController.ts';
import EmailService from '../src/modules/emails/emailService.ts';
import tb_lids from '../src/domain/schemas/tb_lids.ts';
import { env } from '../src/config/env.ts';
import {
  LEAD_STATUS_DEFAULT_MESSAGES,
  LEAD_STATUS_TEMPLATES,
  LEAD_MESSAGE_MAX_LENGTH,
} from '../src/helpers/leadStatusMessages.ts';
import type { ILid } from '../src/types/lid.ts';

const stub = (obj: Record<string, unknown>, key: string, impl: unknown) => {
  const original = obj[key];
  obj[key] = impl;
  after(() => {
    obj[key] = original;
  });
};

const baseLid = (over: Partial<ILid> = {}): ILid => ({
  lidId: 'lid-1',
  email: 'user@test.com',
  phone: null,
  name: null,
  status: 'LEAD',
  googleAccountConfirmed: true,
  consentMarketing: true,
  createdAt: new Date('2026-09-01'),
  updatedAt: new Date('2026-09-01'),
  ...over,
});

// Captura de envios de email templated
interface SentEmail {
  to: string;
  templateKey: string;
  variables: Record<string, unknown>;
}
function stubEmailCapture(): () => SentEmail[] {
  const sent: SentEmail[] = [];
  // @ts-expect-error stub
  stub(EmailService, 'sendTemplated', async (opts: SentEmail) => {
    sent.push(opts);
    return { success: true, message: 'ok' };
  });
  return () => sent;
}

// ── Normalização e validação de e-mail ──

test('normalizeEmail faz trim e lowercase', () => {
  assert.equal(LidService.normalizeEmail('  Maria.Silva@Exemplo.COM  '), 'maria.silva@exemplo.com');
});

test('validateEmailFormat aceita formatos válidos e rejeita inválidos', () => {
  assert.doesNotThrow(() => LidService.validateEmailFormat('a@b.co'));
  assert.doesNotThrow(() => LidService.validateEmailFormat('maria.silva@empresa.com.br'));
  assert.throws(() => LidService.validateEmailFormat(''), /required/i);
  assert.throws(() => LidService.validateEmailFormat('sem-arroba'), /format/i);
  assert.throws(() => LidService.validateEmailFormat('a@b'), /format/i);
  assert.throws(() => LidService.validateEmailFormat('a b@c.com'), /format/i);
});

// ── create: dedup idempotente ──

test('create normaliza o e-mail antes de buscar duplicados', async () => {
  let searched = '';
  // @ts-expect-error stub
  stub(LidRepository, 'findByEmail', async (email: string) => {
    searched = email;
    return null;
  });
  // @ts-expect-error stub
  stub(LidRepository, 'create', async (data: ILid) => baseLid({ ...data } as Partial<ILid>));

  const { lid, isNew } = await LidService.create({ email: '  USER@Test.COM ' });
  assert.equal(searched, 'user@test.com');
  assert.equal(lid.email, 'user@test.com');
  assert.equal(isNew, true);
});

test('create com e-mail já cadastrado é idempotente (isNew=false, não cria)', async () => {
  const existing = baseLid({ status: 'QUALIFIED' });
  // @ts-expect-error stub
  stub(LidRepository, 'findByEmail', async () => existing);
  let created = false;
  // @ts-expect-error stub
  stub(LidRepository, 'create', async () => {
    created = true;
    return existing;
  });

  const { lid, isNew } = await LidService.create({ email: 'user@test.com' });
  assert.equal(isNew, false);
  assert.equal(lid.status, 'QUALIFIED');
  assert.equal(created, false);
});

// ── prepareMessage: defaults por status e texto puro ──

test('prepareMessage sem mensagem usa o texto padrão do status', () => {
  const msg = LidService.prepareMessage('QUALIFIED');
  assert.equal(msg, LEAD_STATUS_DEFAULT_MESSAGES.QUALIFIED);
  assert.match(msg, /APROVADO/i);
});

test('prepareMessage remove tags HTML da mensagem do admin (texto puro)', () => {
  const msg = LidService.prepareMessage(
    'INVITED',
    '<b>Você</b> foi <script>alert(1)</script>convidado!<br>Use o link.'
  );
  assert.ok(!/<[a-z]/i.test(msg), 'não deveria sobrar tags HTML');
  assert.ok(!/script/i.test(msg), 'script deveria ser removido');
  assert.match(msg, /Você foi convidado!/);
});

test('prepareMessage respeita pontuação e quebras de linha do texto puro', () => {
  const original = 'Linha 1.\nLinha 2!\n\nParágrafo novo?';
  const msg = LidService.prepareMessage('QUALIFIED', original);
  assert.equal(msg, original);
});

test('prepareMessage limita a LEAD_MESSAGE_MAX_LENGTH caracteres', () => {
  const msg = LidService.prepareMessage('QUALIFIED', 'x'.repeat(LEAD_MESSAGE_MAX_LENGTH + 500));
  assert.equal(msg.length, LEAD_MESSAGE_MAX_LENGTH);
});

// ── changeStatus: timestamps e emails por transição ──

test('assertValidStatus aceita os 7 do funil e rejeita inválidos', () => {
  assert.doesNotThrow(() => LidService.assertValidStatus('ACTIVE_TESTER'));
  assert.throws(() => LidService.assertValidStatus('ADMIN'), /Invalid status/);
});

test('changeStatus para INVITED seta invitedAt e envia leads/convite-teste com linkConvite do override', async () => {
  const getSent = stubEmailCapture();
  const lid = baseLid();
  // @ts-expect-error stub
  stub(LidRepository, 'getOneById', async () => lid);
  let setData: Record<string, unknown> = {};
  // @ts-expect-error stub
  stub(LidRepository, 'update', async (_id: string, data: Record<string, unknown>) => {
    setData = data;
    return baseLid(data as Partial<ILid>);
  });

  const updated = await LidService.changeStatus('lid-1', {
    status: 'INVITED',
    inviteLink: 'https://play.google.com/apps/testing/override',
  });

  assert.equal(updated.status, 'INVITED');
  assert.ok(setData.invitedAt instanceof Date, 'invitedAt deveria ser um Date');
  const sent = getSent();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].templateKey, LEAD_STATUS_TEMPLATES.INVITED);
  assert.equal(sent[0].to, 'user@test.com');
  assert.equal(sent[0].variables.linkConvite, 'https://play.google.com/apps/testing/override');
  assert.equal(sent[0].variables.mensagem, LEAD_STATUS_DEFAULT_MESSAGES.INVITED);
});

test('changeStatus para INVITED sem override usa env BETA_INVITE_LINK', async () => {
  const getSent = stubEmailCapture();
  const originalEnv = env.BETA_INVITE_LINK;
  env.BETA_INVITE_LINK = 'https://play.google.com/apps/testing/env';
  after(() => {
    env.BETA_INVITE_LINK = originalEnv;
  });

  // @ts-expect-error stub
  stub(LidRepository, 'getOneById', async () => baseLid());
  // @ts-expect-error stub
  stub(LidRepository, 'update', async (_id: string, data: Partial<ILid>) => baseLid(data));

  await LidService.changeStatus('lid-1', { status: 'INVITED' });
  const sent = getSent();
  assert.equal(sent[0].variables.linkConvite, 'https://play.google.com/apps/testing/env');
});

test('changeStatus para OPTED_IN seta optedInAt e envia ativacao-testador', async () => {
  const getSent = stubEmailCapture();
  // @ts-expect-error stub
  stub(LidRepository, 'getOneById', async () => baseLid({ status: 'INVITED' }));
  let setData: Record<string, unknown> = {};
  // @ts-expect-error stub
  stub(LidRepository, 'update', async (_id: string, data: Record<string, unknown>) => {
    setData = data;
    return baseLid(data as Partial<ILid>);
  });

  await LidService.changeStatus('lid-1', { status: 'OPTED_IN' });
  assert.ok(setData.optedInAt instanceof Date);
  assert.equal(getSent()[0].templateKey, 'leads/ativacao-testador');
});

test('changeStatus para ACTIVE_TESTER seta activatedAt', async () => {
  stubEmailCapture();
  // @ts-expect-error stub
  stub(LidRepository, 'getOneById', async () => baseLid({ status: 'OPTED_IN' }));
  let setData: Record<string, unknown> = {};
  // @ts-expect-error stub
  stub(LidRepository, 'update', async (_id: string, data: Record<string, unknown>) => {
    setData = data;
    return baseLid(data as Partial<ILid>);
  });

  await LidService.changeStatus('lid-1', { status: 'ACTIVE_TESTER' });
  assert.ok(setData.activatedAt instanceof Date);
});

test('changeStatus para REJECTED envia qualificacao-reprovado com mensagem custom', async () => {
  const getSent = stubEmailCapture();
  // @ts-expect-error stub
  stub(LidRepository, 'getOneById', async () => baseLid());
  // @ts-expect-error stub
  stub(LidRepository, 'update', async (_id: string, data: Partial<ILid>) => baseLid(data));

  await LidService.changeStatus('lid-1', { status: 'REJECTED', message: 'Obrigado mesmo assim!' });
  const sent = getSent();
  assert.equal(sent[0].templateKey, 'leads/qualificacao-reprovado');
  assert.equal(sent[0].variables.mensagem, 'Obrigado mesmo assim!');
});

test('changeStatus com status inválido lança e não envia email', async () => {
  const getSent = stubEmailCapture();
  await assert.rejects(
    () => LidService.changeStatus('lid-1', { status: 'HACKED' as never }),
    /Invalid status/
  );
  assert.equal(getSent().length, 0);
});

test('changeStatus em lead inexistente lança Lid not found', async () => {
  stubEmailCapture();
  // @ts-expect-error stub
  stub(LidRepository, 'getOneById', async () => null);
  await assert.rejects(
    () => LidService.changeStatus('nope', { status: 'QUALIFIED' }),
    /not found/i
  );
});

test('changeStatus NÃO falha quando o envio de email falha (fire-and-forget)', async () => {
  // SMTP fora do ar: a mudança de status deve concluir normalmente
  // @ts-expect-error stub
  stub(EmailService, 'sendTemplated', async () => {
    throw new Error('Connection timeout');
  });
  // @ts-expect-error stub
  stub(LidRepository, 'getOneById', async () => baseLid());
  // @ts-expect-error stub
  stub(LidRepository, 'update', async (_id: string, data: Partial<ILid>) => baseLid(data));

  const updated = await LidService.changeStatus('lid-1', { status: 'QUALIFIED' });
  assert.equal(updated.status, 'QUALIFIED');
});

test('changeStatus retorna sem esperar o SMTP (email em background)', async () => {
  // Simula SMTP lento (1s). O changeStatus deve responder em <100ms.
  // @ts-expect-error stub
  stub(EmailService, 'sendTemplated', async (opts: SentEmail) => {
    await new Promise((r) => setTimeout(r, 1000));
    return { success: true, message: 'ok' };
  });
  // @ts-expect-error stub
  stub(LidRepository, 'getOneById', async () => baseLid());
  // @ts-expect-error stub
  stub(LidRepository, 'update', async (_id: string, data: Partial<ILid>) => baseLid(data));

  const start = Date.now();
  await LidService.changeStatus('lid-1', { status: 'INVITED' });
  assert.ok(Date.now() - start < 100, 'request não pode aguardar o envio do email');
});

// ── bulkChangeStatus ──

test('bulkChangeStatus atualiza encontrados, reporta notFound e envia um email por lead', async () => {
  const getSent = stubEmailCapture();
  const found = [baseLid({ lidId: 'a' }), baseLid({ lidId: 'b' })];
  // @ts-expect-error stub
  stub(LidRepository, 'findByLidIds', async (ids: string[]) =>
    found.filter((l) => ids.includes(l.lidId))
  );
  // @ts-expect-error stub
  stub(LidRepository, 'getOneById', async (id: string) => found.find((l) => l.lidId === id) ?? null);
  // @ts-expect-error stub
  stub(LidRepository, 'update', async (_id: string, data: Partial<ILid>) => baseLid({ ...data, lidId: _id }));

  const { updated, notFound } = await LidService.bulkChangeStatus(['a', 'b', 'c'], {
    status: 'QUALIFIED',
  });
  assert.equal(updated.length, 2);
  assert.deepEqual(notFound, ['c']);
  assert.equal(getSent().length, 2);
});

test('bulkChangeStatus exige lista não vazia', async () => {
  await assert.rejects(
    () => LidService.bulkChangeStatus([], { status: 'QUALIFIED' }),
    /lidIds/
  );
});

// ── Repositório: normalização de status ausente (leads antigos) ──

test('getOneById devolve LEAD para documento antigo sem status', async () => {
  // @ts-expect-error stub
  stub(tb_lids, 'findOne', () => ({
    // @ts-expect-error stub
    lean: async () => ({ lidId: 'old-1', email: 'old@test.com', createdAt: new Date(), updatedAt: new Date() }),
  }));
  const lid = await LidRepository.getOneById('old-1');
  assert.ok(lid);
  assert.equal(lid.status, 'LEAD');
});

test('findAll normaliza status ausente em todos os documentos', async () => {
  const chain = {
    skip: () => chain,
    limit: () => chain,
    sort: () => chain,
    lean: async () => [
      { lidId: 'old-1', email: 'a@test.com' },
      { lidId: 'new-1', email: 'b@test.com', status: 'INVITED' },
    ],
  };
  // @ts-expect-error stub
  stub(tb_lids, 'find', () => chain);
  // @ts-expect-error stub
  stub(tb_lids, 'countDocuments', async () => 2);

  const result = await LidRepository.findAll({});
  assert.equal(result.lids[0].status, 'LEAD');
  assert.equal(result.lids[1].status, 'INVITED');
});

// ── Renderização: helper nl2br (texto puro → HTML seguro) ──

test('template renderiza mensagem com quebras de linha em <br> e escapa HTML', async () => {
  const html = await EmailService.renderTemplate('leads/qualificacao-aprovado', {
    email: 'user@test.com',
    mensagem: 'Primeira linha.\nSegunda <b>linha</b>!',
  });
  assert.ok(html);
  assert.match(html, /Primeira linha\.<br>Segunda/);
  assert.match(html, /&lt;b&gt;linha&lt;\/b&gt;/, 'HTML do admin deveria ser escapado');
  assert.ok(!/<b>linha<\/b>/.test(html));
});

test('template de convite renderiza o linkConvite como href', async () => {
  const html = await EmailService.renderTemplate('leads/convite-teste', {
    email: 'user@test.com',
    mensagem: 'Aceite o convite.',
    linkConvite: 'https://play.google.com/apps/testing/br.com.ivion',
  });
  assert.ok(html);
  assert.match(html, /href="https:\/\/play\.google\.com\/apps\/testing\/br\.com\.ivion"/);
});

// ── Controller: POST /lids (validações do cadastro público) ──

interface FakeRes {
  statusCode: number;
  body: Record<string, unknown>;
  status: (code: number) => FakeRes;
  json: (payload: Record<string, unknown>) => FakeRes;
}
function fakeRes(): FakeRes {
  const res: FakeRes = {
    statusCode: 0,
    body: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

test('POST /lids rejeita sem confirmação de Conta Google', async () => {
  stubEmailCapture();
  const res = fakeRes();
  // @ts-expect-error fake req
  await LidController.create({ body: { email: 'a@b.co', consentMarketing: true } }, res);
  assert.equal(res.statusCode, 400);
  assert.match(String(res.body.message), /Conta Google/);
});

test('POST /lids rejeita sem aceite dos termos', async () => {
  stubEmailCapture();
  const res = fakeRes();
  // @ts-expect-error fake req
  await LidController.create({ body: { email: 'a@b.co', googleAccountConfirmed: true } }, res);
  assert.equal(res.statusCode, 400);
  assert.match(String(res.body.message), /termos/);
});

test('POST /lids rejeita e-mail em formato inválido', async () => {
  stubEmailCapture();
  const res = fakeRes();
  await LidController.create(
    // @ts-expect-error fake req
    { body: { email: 'nao-e-email', googleAccountConfirmed: true, consentMarketing: true } },
    res
  );
  assert.equal(res.statusCode, 400);
});

test('POST /lids novo lead responde 201 e envia confirmação com status EM VALIDAÇÃO', async () => {
  const getSent = stubEmailCapture();
  // @ts-expect-error stub
  stub(LidRepository, 'findByEmail', async () => null);
  // @ts-expect-error stub
  stub(LidRepository, 'create', async (data: ILid) => baseLid({ ...data } as Partial<ILid>));

  const res = fakeRes();
  await LidController.create(
    // @ts-expect-error fake req
    { body: { email: 'user@test.com', googleAccountConfirmed: true, consentMarketing: true, source: 'influencer' } },
    res
  );
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.success, true);
  const sent = getSent();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].templateKey, 'leads/confirmacao-cadastro');
  assert.match(String(sent[0].variables.mensagem), /EM VALIDAÇÃO/);
});

test('POST /lids lead duplicado responde 200 sem reenviar email', async () => {
  const getSent = stubEmailCapture();
  // @ts-expect-error stub
  stub(LidRepository, 'findByEmail', async () => baseLid());

  const res = fakeRes();
  await LidController.create(
    // @ts-expect-error fake req
    { body: { email: 'user@test.com', googleAccountConfirmed: true, consentMarketing: true } },
    res
  );
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.match(String(res.body.message), /já está cadastrado/);
  assert.equal(getSent().length, 0);
});

test('POST /lids/bulk-status rejeita lidIds vazio', async () => {
  const res = fakeRes();
  // @ts-expect-error fake req
  await LidController.bulkChangeStatus({ body: { lidIds: [], status: 'QUALIFIED' } }, res);
  assert.equal(res.statusCode, 400);
});

test('PATCH status rejeita message acima do limite', async () => {
  const res = fakeRes();
  await LidController.changeStatus(
    // @ts-expect-error fake req
    { params: { lidId: 'lid-1' }, body: { status: 'QUALIFIED', message: 'x'.repeat(LEAD_MESSAGE_MAX_LENGTH + 1) } },
    res
  );
  assert.equal(res.statusCode, 400);
  assert.match(String(res.body.message), /limite/);
});
