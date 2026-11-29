import test from 'node:test';
import assert from 'node:assert/strict';
import { vueVoisine } from '../../apps/mobile/glisser-vues.js';

test('vueVoisine : avance et recule', () => {
  assert.equal(vueVoisine(0, 1, 3), 1);
  assert.equal(vueVoisine(2, -1, 3), 1);
});
test('vueVoisine : bouclage aux extrémités', () => {
  assert.equal(vueVoisine(2, 1, 3), 0);
  assert.equal(vueVoisine(0, -1, 3), 2);
});
