import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filtresParDefaut, elementRetenu, nbFiltresActifs } from '../../shared/utils/filtre-referentiel.js';
import { rechercherElements } from '../../shared/utils/recherche-elements.js';

const complet = { energie_kcal: 1, glucides_g: 1, sucres_g: 1, lipides_g: 1, acides_gras_satures_g: 1, proteines_g: 1, fibres_g: 1, sel_g: 1, index_glycemique: 1 };
const donnees = {
  aliments: [{ id: 'a1', nom: 'Pâtes', est_archive: false }, { id: 'a2', nom: 'Pâtes anciennes', est_archive: true }],
  recettes: [{ id: 'r1', nom: 'Pâtes au pesto', est_archive: false, composition: [] }],
  plats: [],
};

test('filtre : défaut = actifs seulement, aucun filtre compté', () => {
  const f = filtresParDefaut();
  assert.equal(nbFiltresActifs(f), 0);
  assert.equal(elementRetenu('recette', { est_archive: true }, f), false);
});
test('filtre : archivés + actifs s\'additionnent, type désactivé masque la nature', () => {
  const f = filtresParDefaut(); f.archives = true;
  assert.equal(elementRetenu('plat', { est_archive: true }, f), true);
  assert.equal(elementRetenu('plat', { est_archive: false }, f), true);
  f.types.delete('plat');
  assert.equal(elementRetenu('plat', { est_archive: false }, f), false);
  assert.equal(nbFiltresActifs(f), 2);
});
test('recherche : sans filtres les archivés sont exclus ; avec filtres archivés ils reviennent', () => {
  assert.deepEqual(rechercherElements(donnees, 'pates').map((r) => r.nom), ['Pâtes', 'Pâtes anciennes'].filter((n) => n === 'Pâtes').concat(['Pâtes au pesto']));
  const f = filtresParDefaut(); f.archives = true;
  assert.equal(rechercherElements(donnees, 'pates', { filtres: f }).length, 3);
  f.actifs = false;
  assert.deepEqual(rechercherElements(donnees, 'pates', { filtres: f }).map((r) => r.nom), ['Pâtes anciennes']);
});
