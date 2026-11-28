import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validerType, libelleFenetre, traverseMinuit, deplacer, actionsPossibles, separerTypes, heureCourte,
} from '../../shared/utils/types-prise.js';

test('fenêtre : libellé et passage de minuit (RG-TMP-03)', () => {
  assert.equal(libelleFenetre('16:00:00', '18:00:00'), '16:00 – 18:00');
  assert.equal(libelleFenetre('23:00', '05:00'), '23:00 – 05:00 · traverse minuit');
  assert.equal(traverseMinuit('23:00', '05:00'), true);
  assert.equal(traverseMinuit('05:00', '10:00'), false);
  assert.equal(heureCourte('11:30:00'), '11:30');
});

test('validation d\'un type', () => {
  assert.match(validerType({ libelle: ' ', icone: 'x', debut: '10:00', fin: '11:00' }).erreur, /libellé/);
  assert.equal(validerType({ libelle: 'A', icone: '', debut: '10:00', fin: '10:00' }).erreur, 'L\'heure de début et l\'heure de fin doivent être différentes.');
  assert.match(validerType({ libelle: 'A', icone: '', debut: '', fin: '10:00' }).erreur, /heure de début/);
  const ok = validerType({ libelle: ' Brunch ', icone: '', debut: '10:00:00', fin: '23:00' });
  assert.deepEqual(ok.valeurs, { libelle: 'Brunch', icone: '🍽️', fenetre_debut: '10:00', fenetre_fin: '23:00' });
  assert.ok(validerType({ libelle: 'Nuit', icone: '🌌', debut: '23:00', fin: '05:00' }).valeurs);
});

test('déplacement dans la liste', () => {
  assert.deepEqual(deplacer(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a']);
  assert.deepEqual(deplacer(['a', 'b', 'c'], 2, 1), ['a', 'c', 'b']);
  assert.deepEqual(deplacer(['a', 'b', 'c'], 1, 5), ['a', 'b', 'c']);
});

test('archiver / supprimer (RG-TMP-07, CA-12)', () => {
  const normal = { est_type_par_defaut: false, est_archive: false };
  assert.deepEqual(actionsPossibles(normal, 0), { archiver: true, supprimer: true, raison: null });
  const utilise = actionsPossibles(normal, 3);
  assert.equal(utilise.supprimer, false);
  assert.equal(utilise.archiver, true);
  assert.match(utilise.raison, /3 prises alimentaires/);
  assert.match(actionsPossibles(normal, 1).raison, /1 prise alimentaire :/);
  const defaut = actionsPossibles({ est_type_par_defaut: true, est_archive: false }, 0);
  assert.equal(defaut.archiver, false);
  assert.equal(defaut.supprimer, false);
  assert.equal(defaut.raison, 'Désignez d\'abord un autre type par défaut.');
  assert.equal(actionsPossibles({ ...normal, est_archive: true }, 2).archiver, false);
});

test('séparation actifs / archivés triés', () => {
  const { actifs, archives } = separerTypes([
    { libelle: 'B', priorite: 2, est_archive: false }, { libelle: 'Z', priorite: 1, est_archive: true },
    { libelle: 'A', priorite: 1, est_archive: false }, { libelle: 'C', priorite: 3, est_archive: true }]);
  assert.deepEqual(actifs.map((t) => t.libelle), ['A', 'B']);
  assert.deepEqual(archives.map((t) => t.libelle), ['C', 'Z']);
});
