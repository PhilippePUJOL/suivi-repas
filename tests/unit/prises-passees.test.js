import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prisesPasseesACopier, NB_PRISES_PASSEES } from '../../shared/utils/prises-passees.js';

const el = [{ type_element: 'ALIMENT' }];
const prise = (id, typeId, horodatage, elements = el) => ({ id, type_prise_alimentaire_id: typeId, horodatage_prise: horodatage, elements });

const prises = [
  prise('d1', 'dej', '2026-12-01T12:00:00'),
  prise('d5', 'dej', '2026-12-05T12:30:00'),
  prise('d2', 'dej', '2026-12-02T12:00:00'),
  prise('d4', 'dej', '2026-12-04T12:00:00'),
  prise('d3', 'dej', '2026-12-03T13:00:00'),
  prise('vide', 'dej', '2026-12-04T19:00:00', []),
  prise('din', 'din', '2026-12-04T20:00:00'),
];

test('4 dernières prises du type, de la plus récente à la plus ancienne', () => {
  const r = prisesPasseesACopier(prises, { typeId: 'dej', avant: new Date('2026-12-06T12:00:00') });
  assert.equal(NB_PRISES_PASSEES, 4);
  assert.deepEqual(r.map((p) => p.id), ['d5', 'd4', 'd3', 'd2']);
});

test('seules les prises strictement antérieures à la date et l\'heure choisies', () => {
  const r = prisesPasseesACopier(prises, { typeId: 'dej', avant: new Date('2026-12-05T12:30:00') });
  assert.deepEqual(r.map((p) => p.id), ['d4', 'd3', 'd2', 'd1']);
  const r2 = prisesPasseesACopier(prises, { typeId: 'dej', avant: new Date('2026-12-02T08:00:00') });
  assert.deepEqual(r2.map((p) => p.id), ['d1']);
});

test('filtre sur le type ; prise sans élément exclue ; sans type, aucune proposition', () => {
  assert.deepEqual(prisesPasseesACopier(prises, { typeId: 'din', avant: new Date('2026-12-06T00:00:00') }).map((p) => p.id), ['din']);
  assert.ok(!prisesPasseesACopier(prises, { typeId: 'dej', avant: new Date('2026-12-06T00:00:00'), max: 10 }).some((p) => p.id === 'vide'));
  assert.deepEqual(prisesPasseesACopier(prises, { typeId: null, avant: new Date() }), []);
});
