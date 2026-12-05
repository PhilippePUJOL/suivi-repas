import test from 'node:test';
import assert from 'node:assert/strict';
import { normaliserRecherche, correspondRecherche } from '../../shared/utils/recherche-texte.js';

test('casse, accents et ligatures sont neutralisés', () => {
  assert.equal(normaliserRecherche('  ÉCLAIR  ï '), 'eclair i');
  assert.equal(normaliserRecherche('Cœur'), 'coeur');
  assert.equal(normaliserRecherche('oeuf'), normaliserRecherche('œuf'));
  assert.equal(normaliserRecherche('Œuf'), 'oeuf');
  assert.equal(normaliserRecherche(null), '');
});

test('correspondance : tous les mots, quel que soit l\'ordre', () => {
  assert.ok(correspondRecherche('Œufs brouillés', 'OEUF brouille'));
  assert.ok(correspondRecherche('Crème fraîche', 'creme'));
  assert.ok(correspondRecherche('Cœur de palmier', 'coeur'));
  assert.ok(correspondRecherche('Cœur de palmier', 'palmier oe'));
  assert.ok(correspondRecherche('Pâtes', ''));
  assert.ok(!correspondRecherche('Pâtes', 'riz'));
});
