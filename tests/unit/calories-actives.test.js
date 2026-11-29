import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validerCaloriesActives, libelleCaloriesActives } from '../../shared/utils/calories-actives.js';

test('saisie vide = 0 ; virgule acceptée ; arrondi à une décimale', () => {
  assert.deepEqual(validerCaloriesActives(''), { valeur: 0 });
  assert.deepEqual(validerCaloriesActives('320,46'), { valeur: 320.5 });
  assert.deepEqual(validerCaloriesActives('0'), { valeur: 0 });
});

test('valeurs invalides refusées', () => {
  assert.ok(validerCaloriesActives('abc').erreur);
  assert.ok(validerCaloriesActives('-1').erreur);
  assert.ok(validerCaloriesActives('20001').erreur);
  assert.deepEqual(validerCaloriesActives('20000'), { valeur: 20000 });
});

test('libellé : 0 par défaut', () => {
  assert.equal(libelleCaloriesActives(0), '0 kcal actives');
  assert.equal(libelleCaloriesActives(undefined), '0 kcal actives');
  assert.match(libelleCaloriesActives(1250), /^1\s?250 kcal actives$/u);
});
