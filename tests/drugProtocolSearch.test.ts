import { test, after } from 'node:test';
import assert from 'node:assert/strict';

import { escapeRegex } from '../src/helpers/escapeRegex.ts';
import tb_drugs from '../src/domain/schemas/tb_drugs.ts';
import tb_protocols from '../src/domain/schemas/tb_protocols.ts';
import DrugRepository from '../src/modules/drugs/drugRepository.ts';
import ProtocolRepository from '../src/modules/protocols/protocolRepository.ts';
import DrugController from '../src/modules/drugs/drugController.ts';
import ProtocolController from '../src/modules/protocols/protocolController.ts';
import DrugService from '../src/modules/drugs/drugService.ts';
import ProtocolService from '../src/modules/protocols/protocolService.ts';

type FindFilter = Record<string, unknown>;

const chainable = (result: unknown[]) => ({
  skip: () => ({
    limit: () => ({
      sort: () => ({ lean: async () => result }),
    }),
  }),
});

const stubModel = (
  model: { find: (filter: FindFilter) => unknown; countDocuments: (filter: FindFilter) => Promise<number> },
): { filters: FindFilter[] } => {
  const captured: FindFilter[] = [];
  const originalFind = model.find;
  const originalCount = model.countDocuments;
  // @ts-expect-error test stub
  model.find = (filter: FindFilter) => {
    captured.push(filter);
    return chainable([]);
  };
  // @ts-expect-error test stub
  model.countDocuments = async (filter: FindFilter) => {
    captured.push(filter);
    return 0;
  };
  after(() => {
    // @ts-expect-error restore
    model.find = originalFind;
    // @ts-expect-error restore
    model.countDocuments = originalCount;
  });
  return { filters: captured };
};

const fakeRes = () => {
  const res: { statusCode?: number; body?: Record<string, unknown> } = {};
  const response = {
    status(code: number) {
      res.statusCode = code;
      return response;
    },
    json(body: Record<string, unknown>) {
      res.body = body;
      return response;
    },
  };
  return { response, res };
};

const stubService = <T extends { getAll: (...args: never[]) => unknown }>(
  service: T,
  result: unknown,
): { captured: unknown[] } => {
  const captured: unknown[] = [];
  const original = service.getAll;
  // @ts-expect-error test stub
  service.getAll = async (options: unknown) => {
    captured.push(options);
    return result;
  };
  after(() => {
    // @ts-expect-error restore
    service.getAll = original;
  });
  return { captured };
};

// ── escapeRegex ──

test('escapeRegex escapa caracteres especiais de regex', () => {
  assert.equal(escapeRegex('dip(eno'), 'dip\\(eno');
  assert.equal(escapeRegex('a+b*c?'), 'a\\+b\\*c\\?');
  assert.equal(escapeRegex('Soro Glicose 5%'), 'Soro Glicose 5%');
});

// ── DrugRepository.findAll ──

test('DrugRepository sem filtros busca apenas deletedAt null (não filtrada)', async () => {
  const { filters } = stubModel(tb_drugs);
  await DrugRepository.findAll();
  assert.deepEqual(filters[0], { deletedAt: null });
  assert.deepEqual(filters[1], { deletedAt: null });
});

test('DrugRepository com name monta $or case-insensitive em name/genericName', async () => {
  const { filters } = stubModel(tb_drugs);
  await DrugRepository.findAll({ page: 1, limit: 20, name: 'dipi' });
  const or = filters[0]['$or'] as { name: RegExp; genericName?: RegExp }[];
  assert.equal(or.length, 2);
  assert.match('Dipirona Sódica', or[0].name);
  assert.match('Metamizol DIPI', (or[1] as { genericName: RegExp }).genericName);
  assert.ok(or[0].name.flags.includes('i'));
});

test('DrugRepository com category filtra por categoria', async () => {
  const { filters } = stubModel(tb_drugs);
  await DrugRepository.findAll({ category: 'analgesicos' });
  assert.equal(filters[0]['category'], 'analgesicos');
});

test('DrugRepository com name contendo regex malicioso não quebra', async () => {
  const { filters } = stubModel(tb_drugs);
  await DrugRepository.findAll({ name: 'a(.*)+$' });
  const or = filters[0]['$or'] as { name: RegExp }[];
  assert.ok(or[0].name instanceof RegExp);
  assert.ok(!or[0].name.test('axxx'));
});

// ── ProtocolRepository.findAll ──

test('ProtocolRepository sem filtros busca apenas deletedAt null (não filtrada)', async () => {
  const { filters } = stubModel(tb_protocols);
  await ProtocolRepository.findAll();
  assert.deepEqual(filters[0], { deletedAt: null });
});

test('ProtocolRepository com name monta $or em name/description', async () => {
  const { filters } = stubModel(tb_protocols);
  await ProtocolRepository.findAll({ name: 'paro' });
  const or = filters[0]['$or'] as { name: RegExp; description?: RegExp }[];
  assert.equal(or.length, 2);
  assert.match('Protocolo de Paro Cardíaco', or[0].name);
  assert.ok(or[1].description);
});

test('ProtocolRepository com category filtra por categoria', async () => {
  const { filters } = stubModel(tb_protocols);
  await ProtocolRepository.findAll({ category: 'emergencia' });
  assert.equal(filters[0]['category'], 'emergencia');
});

// ── Controllers: parsing de query params (name/search) ──

test('DrugController aceita name e search (alias) e paginação', async () => {
  const { captured } = stubService(DrugService, { drugs: [], total: 0, page: 1, limit: 20, totalPages: 0 });
  const { response, res } = fakeRes();
  // @ts-expect-error minimal req
  await DrugController.getAll({ query: { page: '2', limit: '50', search: 'dipi' } }, response);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(captured[0], { page: 2, limit: 50, name: 'dipi' });

  const { response: r2 } = fakeRes();
  // @ts-expect-error minimal req
  await DrugController.getAll({ query: { name: 'dipi', category: 'analgesicos' } }, r2);
  assert.deepEqual(captured[1], { page: 1, limit: 20, category: 'analgesicos', name: 'dipi' });
});

test('DrugController sem termo de busca não filtra (lista completa)', async () => {
  const { captured } = stubService(DrugService, { drugs: [], total: 0, page: 1, limit: 20, totalPages: 0 });
  const { response } = fakeRes();
  // @ts-expect-error minimal req
  await DrugController.getAll({ query: {} }, response);
  assert.deepEqual(captured[0], { page: 1, limit: 20 });
});

test('ProtocolController aceita name e search (alias) + category', async () => {
  const { captured } = stubService(ProtocolService, { protocols: [], total: 0, page: 1, limit: 20, totalPages: 0 });
  const { response, res } = fakeRes();
  // @ts-expect-error minimal req
  await ProtocolController.getAll({ query: { search: 'paro', category: 'emergencia' } }, response);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(captured[0], { page: 1, limit: 20, category: 'emergencia', name: 'paro' });

  const { response: r2 } = fakeRes();
  // @ts-expect-error minimal req
  await ProtocolController.getAll({ query: { name: 'paro' } }, r2);
  assert.deepEqual(captured[1], { page: 1, limit: 20, name: 'paro' });
});

test('ProtocolController sem termo não filtra (lista completa)', async () => {
  const { captured } = stubService(ProtocolService, { protocols: [], total: 0, page: 1, limit: 20, totalPages: 0 });
  const { response } = fakeRes();
  // @ts-expect-error minimal req
  await ProtocolController.getAll({ query: {} }, response);
  assert.deepEqual(captured[0], { page: 1, limit: 20 });
});
