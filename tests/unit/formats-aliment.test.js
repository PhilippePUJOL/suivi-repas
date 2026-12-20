import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatsDefinis, formatsNonCroissants, motifFormatInvalide, CHAMPS_FORMATS } from '../../shared/utils/formats-aliment.js';

test('RG-REF-08 : formats définis de XS à XL, libellé « M · 120 g », aucun format = liste vide', () => {
  const pomme = { poids_format_s_g: 120, poids_format_m_g: '180', poids_format_l_g: 220, poids_format_xs_g: null, poids_format_xl_g: undefined };
  assert.deepEqual(formatsDefinis(pomme).map((f) => f.libelle), ['S · 120 g', 'M · 180 g', 'L · 220 g']);
  assert.deepEqual(formatsDefinis({}), []);
  assert.deepEqual(formatsDefinis(null), []);
  assert.equal(CHAMPS_FORMATS.length, 5);
});

test('RG-REF-08 : un format nul ou négatif est refusé, vide accepté', () => {
  assert.equal(motifFormatInvalide(''), null);
  assert.equal(motifFormatInvalide(null), null);
  assert.equal(motifFormatInvalide(120.5), null);
  assert.ok(motifFormatInvalide(0));
  assert.ok(motifFormatInvalide(-3));
  assert.ok(motifFormatInvalide('abc'));
});

test('RG-REF-08 : avertissement si les formats renseignés ne croissent pas strictement', () => {
  assert.equal(formatsNonCroissants({ poids_format_s_g: 120, poids_format_m_g: 180, poids_format_l_g: 220 }), false);
  assert.equal(formatsNonCroissants({ poids_format_s_g: 120, poids_format_m_g: 100 }), true);
  assert.equal(formatsNonCroissants({ poids_format_s_g: 120, poids_format_m_g: 120 }), true);
  assert.equal(formatsNonCroissants({ poids_format_xs_g: 50, poids_format_xl_g: 300 }), false); // formats manquants ignorés
  assert.equal(formatsNonCroissants({ poids_format_m_g: 180 }), false);
  assert.equal(formatsNonCroissants({}), false);
});
