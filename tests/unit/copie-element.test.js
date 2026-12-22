import test from 'node:test';
import assert from 'node:assert/strict';
import { nomCopieParDefaut, nomDejaPris, preparerCopie } from '../../shared/utils/copie-element.js';

test('nom par défaut : « <nom> (copie) »', () => {
  assert.equal(nomCopieParDefaut('  Gratin dauphinois '), 'Gratin dauphinois (copie)');
  assert.equal(nomCopieParDefaut(null), '(copie)');
});

test('nom déjà pris : tolérant à la casse et aux accents, jamais pour un nom vide', () => {
  assert.equal(nomDejaPris('Crème fraîche', ['creme fraiche']), true);
  assert.equal(nomDejaPris('Lait', ['Lait entier']), false);
  assert.equal(nomDejaPris('  ', ['']), false);
  assert.equal(nomDejaPris('Lait'), false);
});

test('copie d\'un aliment : ni id, ni archivage, ni base courante, ni dérogation manuelle', () => {
  const a = { id: 'a1', nom: 'Riz', icone: '🍚', est_cuisinable: true, rendement_cuisson: 2.3, energie_kcal: 130, est_archive: true,
    est_base_courante: true, grammage_base_defaut: 10, est_non_evalue_manuel: true, poids_format_m_g: 180 };
  const c = preparerCopie(a, 'ALIMENT', 'Riz complet');
  assert.equal(c.id, undefined);
  assert.equal(c.nom, 'Riz complet');
  assert.equal(c.est_archive, false);
  assert.equal(c.est_base_courante, false);
  assert.equal(c.grammage_base_defaut, null);
  assert.equal(c.est_non_evalue_manuel, false);
  assert.equal(c.rendement_cuisson, 2.3);
  assert.equal(c.poids_format_m_g, 180);
  assert.equal(a.id, 'a1'); // l'original n'est pas modifié
});

test('copie d\'une recette : lignes, poids et état conservés, lignes supprimées écartées', () => {
  const r = { id: 'r1', nom: 'Gratin', poids_total_net_g: 1000, nombre_parts: 4, est_archive: false, compositions: [
    { id: 'c1', recette_id: 'r1', aliment: { id: 'x', nom: 'Lait' }, etat_aliment: null, poids_g: 250, est_element_supprime: false },
    { id: 'c2', recette_id: 'r1', aliment: null, etat_aliment: null, poids_g: 10, est_element_supprime: true }] };
  const c = preparerCopie(r, 'RECETTE', 'Gratin sans crème');
  assert.equal(c.id, undefined);
  assert.equal(c.nombre_parts, 4);
  assert.equal(c.compositions.length, 1);
  assert.deepEqual(Object.keys(c.compositions[0]).sort(), ['aliment', 'est_element_supprime', 'etat_aliment', 'poids_g']);
});

test('copie d\'un plat préparé et type inconnu', () => {
  const p = { id: 'p1', nom: 'Lasagnes', base_valeurs: 'PLAT_ENTIER', poids_total_g: 800, est_archive: true };
  const c = preparerCopie(p, 'PLAT_PREPARE', 'Lasagnes maison');
  assert.deepEqual([c.id, c.nom, c.base_valeurs, c.est_archive], [undefined, 'Lasagnes maison', 'PLAT_ENTIER', false]);
  assert.throws(() => preparerCopie(p, 'AUTRE', 'x'));
});
