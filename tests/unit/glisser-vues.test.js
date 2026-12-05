import test from 'node:test';
import assert from 'node:assert/strict';
import { vueVoisine, voisinDansListe } from '../../apps/mobile/glisser-vues.js';

test('vueVoisine : avance et recule', () => {
  assert.equal(vueVoisine(0, 1, 3), 1);
  assert.equal(vueVoisine(2, -1, 3), 1);
});
test('vueVoisine : bouclage aux extrémités', () => {
  assert.equal(vueVoisine(2, 1, 3), 0);
  assert.equal(vueVoisine(0, -1, 3), 2);
});

test('voisinDansListe : prise suivante et précédente avec bouclage (F-EDIT-06)', () => {
  const ids = ['p0800', 'p1230', 'p1945'];
  assert.equal(voisinDansListe(ids, 'p1230', 1), 'p1945');
  assert.equal(voisinDansListe(ids, 'p1945', 1), 'p0800');
  assert.equal(voisinDansListe(ids, 'p0800', -1), 'p1945');
  assert.equal(voisinDansListe(ids, 'p1230', -1), 'p0800');
});
test('voisinDansListe : aucune voisine si la prise est seule ou absente', () => {
  assert.equal(voisinDansListe(['p1'], 'p1', 1), null);
  assert.equal(voisinDansListe(['p1', 'p2'], 'p3', 1), null);
});
