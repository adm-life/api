import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Resend } from 'resend';

import { resolveEmailProvider } from '../src/providers/emailSender.ts';
import { sendViaResend } from '../src/providers/resendSender.ts';
import { env } from '../src/config/env.ts';

const stub = (obj: Record<string, unknown>, key: string, impl: unknown) => {
  const original = obj[key];
  obj[key] = impl;
  after(() => {
    obj[key] = original;
  });
};

const opts = {
  to: 'user@test.com',
  subject: 'Assunto',
  html: '<p>corpo</p>',
};

// ── resolveEmailProvider ──

test('provider forçado por EMAIL_PROVIDER tem prioridade', () => {
  stub(env, 'EMAIL_PROVIDER', 'smtp');
  stub(env, 'RESEND_API_KEY', 're_qualquer');
  assert.equal(resolveEmailProvider(), 'smtp');

  stub(env, 'EMAIL_PROVIDER', 'RESEND'); // case-insensitive
  assert.equal(resolveEmailProvider(), 'resend');
});

test('sem EMAIL_PROVIDER: resend quando há chave, smtp quando não', () => {
  stub(env, 'EMAIL_PROVIDER', '');
  stub(env, 'RESEND_API_KEY', 're_x');
  assert.equal(resolveEmailProvider(), 'resend');

  stub(env, 'RESEND_API_KEY', '');
  assert.equal(resolveEmailProvider(), 'smtp');
});

// ── sendViaResend (client injetado — sem rede) ──

test('sendViaResend envia com sucesso via client injetado', async () => {
  let payload: Record<string, unknown> | null = null;
  const fake = {
    emails: {
      send: async (p: Record<string, unknown>) => {
        payload = p;
        return { data: { id: 'msg-1' }, error: null };
      },
    },
  } as unknown as Resend;

  const ok = await sendViaResend(opts, fake);
  assert.equal(ok, true);
  assert.equal(payload!.to, 'user@test.com');
  assert.equal(payload!.subject, 'Assunto');
  assert.equal(payload!.from, 'IVION <noreplay@ivion.com.br>');
});

test('sendViaResend retorna false quando a API responde com error', async () => {
  const fake = {
    emails: {
      send: async () => ({ data: null, error: { message: 'domain not verified' } }),
    },
  } as unknown as Resend;

  assert.equal(await sendViaResend(opts, fake), false);
});

test('sendViaResend retorna false (não lança) quando o client estoura', async () => {
  const fake = {
    emails: {
      send: async () => {
        throw new Error('network down');
      },
    },
  } as unknown as Resend;

  assert.equal(await sendViaResend(opts, fake), false);
});

test('sendViaResend sem RESEND_API_KEY configurada retorna false', async () => {
  stub(env, 'RESEND_API_KEY', '');
  assert.equal(await sendViaResend(opts), false);
});
