import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BANQUE_ICONES, CATEGORIES_ICONES, rechercherIcones, validerIcone, ICONE_RECETTE, ICONE_PLAT_PREPARE,
} from '../../shared/utils/banque-icones.js';

test('la banque est dédoublonnée et chaque icône a une catégorie connue', () => {
  const icones = BANQUE_ICONES.map((i) => i.icone);
  assert.equal(new Set(icones).size, icones.length);
  const codes = new Set(CATEGORIES_ICONES.map((c) => c.code));
  assert.ok(BANQUE_ICONES.every((i) => codes.has(i.categorie)));
  assert.ok(BANQUE_ICONES.length >= 120);
});

test('recherche insensible aux accents et à la casse, tous les mots requis', () => {
  assert.ok(rechercherIcones('Pâtes').some((i) => i.icone === '🍝'));
  assert.ok(rechercherIcones('petit déjeuner').some((i) => i.icone === '🥐'));
  assert.deepEqual(rechercherIcones('zzzz'), []);
  assert.equal(rechercherIcones('').length, BANQUE_ICONES.length);
});

test('filtre par catégorie', () => {
  const fruits = rechercherIcones('', 'fruits');
  assert.ok(fruits.length > 10 && fruits.every((i) => i.categorie === 'fruits'));
  assert.ok(rechercherIcones('pomme', 'legumes').some((i) => i.icone === '🥔'));
});

test('icônes fixes de la recette et du plat préparé', () => {
  assert.equal(ICONE_RECETTE, '🥣');
  assert.equal(ICONE_PLAT_PREPARE, '🍱');
});

test('validation de la saisie libre', () => {
  assert.deepEqual(validerIcone('  '), { valeur: null });
  assert.ok(validerIcone('', { obligatoire: true }).erreur);
  assert.deepEqual(validerIcone('🍎'), { valeur: '🍎' });
  assert.ok(validerIcone('abc def').erreur);
  assert.ok(validerIcone('123456789').erreur);
});
