import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GRANDEURS_AFFICHAGE, GRANDEURS_AGREGEABLES, GRANDEURS_ALIMENT_AFFICHAGE } from '../../shared/utils/grandeurs.js';
import { GRANDEURS_CIBLE } from '../../shared/utils/cibles-config.js';

test('ordre d\'affichage : kcal, lipides dont saturés, glucides dont sucres, protéines, fibres, sel', () => {
  assert.deepEqual(GRANDEURS_AFFICHAGE, [
    'energie_kcal', 'lipides_g', 'acides_gras_satures_g', 'glucides_g', 'sucres_g', 'proteines_g', 'fibres_g', 'sel_g',
  ]);
  assert.deepEqual([...GRANDEURS_AFFICHAGE].sort(), [...GRANDEURS_AGREGEABLES].sort());
  assert.equal(GRANDEURS_ALIMENT_AFFICHAGE.at(-1), 'index_glycemique');
});

test('les cibles suivent le même ordre', () => {
  assert.deepEqual(GRANDEURS_CIBLE, ['ENERGIE_KCAL', 'LIPIDES_G', 'ACIDES_GRAS_SATURES_G', 'GLUCIDES_G', 'SUCRES_G', 'PROTEINES_G', 'FIBRES_G', 'SEL_G']);
});
