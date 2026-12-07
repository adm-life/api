import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcrypt';

import {
  generatePasswordResetToken,
  normalizePasswordResetToken,
  isValidPasswordResetTokenFormat,
  PASSWORD_RESET_TOKEN_LENGTH,
} from '../src/helpers/passwordResetToken.ts';
import UserService from '../src/modules/users/userService.ts';
import UserRepository from '../src/modules/users/userRepository.ts';
import TokenService from '../src/modules/users/tokenService.ts';
import EmailService from '../src/modules/emails/emailService.ts';

const stub = (obj: Record<string, unknown>, key: string, impl: unknown) => {
  const original = obj[key];
  obj[key] = impl;
  after(() => {
    obj[key] = original;
  });
};

const baseUser = {
  userId: 'u-1',
  name: 'Maria',
  lastName: 'Silva',
  email: 'maria@test.com',
  passwordResetToken: null as string | null,
  passwordResetExpires: null as Date | null,
};

// ── Helper de token ──

test('generatePasswordResetToken gera 6 caracteres do alfabeto sem ambiguidade', () => {
  const token = generatePasswordResetToken();
  assert.equal(token.length, PASSWORD_RESET_TOKEN_LENGTH);
  assert.match(token, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
});

test('validação de formato aceita minúsculas (normaliza) e rejeita tamanho/alfabeto errados', () => {
  assert.equal(isValidPasswordResetTokenFormat('abc234'), true);
  assert.equal(normalizePasswordResetToken(' abc234 '), 'ABC234');
  assert.equal(isValidPasswordResetTokenFormat('AB12'), false);
  assert.equal(isValidPasswordResetTokenFormat('ABCIO01'), false);
});

// ── forgotPassword ──

test('forgotPassword salva hash do token e envia email com código de 6 caracteres', async () => {
  const user = { ...baseUser };
  // @ts-expect-error stub
  stub(UserRepository, 'getOneByEmail', async () => user);

  let savedHash = '';
  // @ts-expect-error stub
  stub(UserRepository, 'setPasswordReset', async (_id: string, hash: string) => {
    savedHash = hash;
    return user;
  });

  let sent: { templateKey: string; variables: Record<string, unknown> } | null = null;
  // @ts-expect-error stub
  stub(EmailService, 'sendTemplated', async (opts: { templateKey: string; variables: Record<string, unknown> }) => {
    sent = { templateKey: opts.templateKey, variables: opts.variables };
    return { success: true, message: 'ok' };
  });

  const result = await UserService.forgotPassword('maria@test.com');
  assert.match(result.message, /código/i);

  assert.ok(sent, 'email deveria ter sido enviado');
  assert.equal(sent!.templateKey, 'acesso/recuperacao-senha');
  const code = String(sent!.variables.code);
  assert.equal(code.length, 6);
  assert.ok(isValidPasswordResetTokenFormat(code));

  // Token armazenado como hash bcrypt, nunca em texto puro
  assert.notEqual(savedHash, code);
  assert.ok(await bcrypt.compare(code, savedHash));
});

test('forgotPassword para email inexistente não envia email e responde igual', async () => {
  // @ts-expect-error stub
  stub(UserRepository, 'getOneByEmail', async () => null);
  let emailSent = false;
  // @ts-expect-error stub
  stub(EmailService, 'sendTemplated', async () => {
    emailSent = true;
    return { success: true, message: 'ok' };
  });

  const result = await UserService.forgotPassword('ninguem@test.com');
  assert.equal(emailSent, false);
  assert.match(result.message, /Se o email estiver cadastrado/);
});

// ── resetPassword ──

const setupResetStub = (overrides: Partial<typeof baseUser> = {}) => {
  const user = { ...baseUser, ...overrides };
  // @ts-expect-error stub
  stub(UserRepository, 'getOneByEmail', async () => (overrides.email === null ? null : user));
  return user;
};

test('resetPassword com token válido troca senha, limpa token, revoga sessões e confirma por email', async () => {
  const token = 'ABC234';
  const hash = await bcrypt.hash(token, 10);
  setupResetStub({
    passwordResetToken: hash,
    passwordResetExpires: new Date(Date.now() + 30 * 60 * 1000),
  });

  let newPasswordHash = '';
  let cleared = false;
  let revoked = false;
  let sentKey = '';
  // @ts-expect-error stub
  stub(UserRepository, 'updatePasswordById', async (_id: string, pwd: string) => {
    newPasswordHash = pwd;
    return null;
  });
  // @ts-expect-error stub
  stub(UserRepository, 'clearPasswordReset', async () => {
    cleared = true;
  });
  // @ts-expect-error stub
  stub(TokenService, 'revokeAllUserTokens', async () => {
    revoked = true;
  });
  // @ts-expect-error stub
  stub(EmailService, 'sendTemplated', async (opts: { templateKey: string }) => {
    sentKey = opts.templateKey;
    return { success: true, message: 'ok' };
  });

  const result = await UserService.resetPassword('maria@test.com', 'abc234', 'novaSenha123');
  assert.match(result.message, /Password updated/);
  assert.ok(await bcrypt.compare('novaSenha123', newPasswordHash));
  assert.equal(cleared, true);
  assert.equal(revoked, true);
  assert.equal(sentKey, 'acesso/senha-alterada');
});

test('resetPassword rejeita token expirado', async () => {
  const hash = await bcrypt.hash('ABC234', 10);
  setupResetStub({
    passwordResetToken: hash,
    passwordResetExpires: new Date(Date.now() - 1000),
  });
  let cleared = false;
  // @ts-expect-error stub
  stub(UserRepository, 'clearPasswordReset', async () => {
    cleared = true;
  });

  await assert.rejects(
    () => UserService.resetPassword('maria@test.com', 'ABC234', 'novaSenha123'),
    /Invalid or expired token/,
  );
  assert.equal(cleared, true);
});

test('resetPassword rejeita token incorreto', async () => {
  const hash = await bcrypt.hash('ABC234', 10);
  setupResetStub({
    passwordResetToken: hash,
    passwordResetExpires: new Date(Date.now() + 30 * 60 * 1000),
  });

  await assert.rejects(
    () => UserService.resetPassword('maria@test.com', 'ZZZ999', 'novaSenha123'),
    /Invalid or expired token/,
  );
});

test('resetPassword rejeita formato inválido sem consultar o banco', async () => {
  let queried = false;
  // @ts-expect-error stub
  stub(UserRepository, 'getOneByEmail', async () => {
    queried = true;
    return null;
  });

  await assert.rejects(
    () => UserService.resetPassword('maria@test.com', 'AB', 'novaSenha123'),
    /Invalid or expired token/,
  );
  assert.equal(queried, false);
});

test('resetPassword rejeita senha curta', async () => {
  setupResetStub();
  await assert.rejects(
    () => UserService.resetPassword('maria@test.com', 'ABC234', '123'),
    /at least 6 characters/,
  );
});
