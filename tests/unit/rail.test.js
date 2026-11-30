import { test } from 'node:test';
import assert from 'node:assert/strict';
import { etatRail } from '../../shared/utils/rail.js';

test('rail : au départ, fondu à droite seulement', () => {
  const e = etatRail({ scrollLeft: 0, scrollWidth: 600, clientWidth: 300 });
  assert.equal(e.aGauche, false); assert.equal(e.aDroite, true); assert.equal(e.sansDebord, false);
  assert.equal(e.largeurPct, 50); assert.equal(e.positionPct, 0);
});
test('rail : au milieu, fondu des deux côtés', () => {
  const e = etatRail({ scrollLeft: 150, scrollWidth: 600, clientWidth: 300 });
  assert.equal(e.aGauche, true); assert.equal(e.aDroite, true); assert.equal(e.positionPct, 25);
});
test('rail : en bout, fondu à gauche seulement, curseur au bout', () => {
  const e = etatRail({ scrollLeft: 300, scrollWidth: 600, clientWidth: 300 });
  assert.equal(e.aGauche, true); assert.equal(e.aDroite, false); assert.equal(e.positionPct, 50);
});
test('rail : sans débordement, aucun signal', () => {
  const e = etatRail({ scrollLeft: 0, scrollWidth: 300, clientWidth: 300 });
  assert.equal(e.sansDebord, true); assert.equal(e.aDroite, false); assert.equal(e.aGauche, false);
});
test('rail : curseur d\'au moins 20 %', () => {
  assert.equal(etatRail({ scrollLeft: 0, scrollWidth: 3000, clientWidth: 300 }).largeurPct, 20);
});
