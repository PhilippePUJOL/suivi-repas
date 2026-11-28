import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validerCible, libelleDefinition, cibleEffective, libelleEffective, poidsApplicable, validerPoids,
  dateEffetSuivante, basesPossibles,
} from '../../shared/utils/cibles-config.js';

const plage = (o) => ({ grandeur: 'FIBRES_G', forme: 'PLAGE', base: 'ABSOLUE', valeur: '', basse: '', haute: '', ...o });

test('validation : plage et valeur (RG-CIB-01, CA-16)', () => {
  assert.equal(validerCible(plage({ basse: '38', haute: '25' })).erreur, 'La valeur basse doit être inférieure à la valeur haute.');
  assert.equal(validerCible(plage({ basse: '25', haute: '25' })).erreur, 'La valeur basse doit être inférieure à la valeur haute.');
  assert.match(validerCible(plage({})).erreur, /au moins une borne/);
  assert.deepEqual(validerCible(plage({ basse: '25', haute: '38' })).ligne,
    { grandeur: 'FIBRES_G', forme_cible: 'PLAGE', base_cible: 'ABSOLUE', valeur_cible: null, valeur_basse: 25, valeur_haute: 38 });
  assert.equal(validerCible(plage({ haute: '5,5' })).ligne.valeur_haute, 5.5);
  assert.ok(validerCible(plage({ basse: '0', haute: '5' })).ligne);
  assert.match(validerCible(plage({ basse: '-1', haute: '5' })).erreur, /positifs/);
  assert.match(validerCible({ grandeur: 'SEL_G', forme: 'VALEUR', base: 'ABSOLUE', valeur: '0' }).erreur, /strictement positif/);
  assert.deepEqual(validerCible({ grandeur: 'SEL_G', forme: 'VALEUR', base: 'ABSOLUE', valeur: '5' }).ligne.valeur_cible, 5);
});

test('index glycémique refusé ; énergie : valeur absolue seulement ; % réservé à cinq grandeurs', () => {
  assert.match(validerCible({ grandeur: 'INDEX_GLYCEMIQUE', forme: 'VALEUR', base: 'ABSOLUE', valeur: '50' }).erreur, /Aucune cible/);
  assert.match(validerCible({ grandeur: 'ENERGIE_KCAL', forme: 'PLAGE', base: 'ABSOLUE', basse: '1', haute: '2' }).erreur, /valeur absolue/);
  assert.match(validerCible({ grandeur: 'ENERGIE_KCAL', forme: 'VALEUR', base: 'PAR_KG', valeur: '30' }).erreur, /valeur absolue/);
  assert.match(validerCible(plage({ base: 'POURCENTAGE_ENERGIE', haute: '5' })).erreur, /non permise/);
  assert.deepEqual(basesPossibles('FIBRES_G'), ['ABSOLUE', 'PAR_KG']);
  assert.ok(basesPossibles('LIPIDES_G').includes('POURCENTAGE_ENERGIE'));
});

test('libellés de définition', () => {
  const c = (o) => ({ grandeur: 'SEL_G', forme_cible: 'PLAGE', base_cible: 'ABSOLUE', valeur_cible: null, valeur_basse: null, valeur_haute: null, ...o });
  assert.equal(libelleDefinition(null), 'Aucune cible');
  assert.equal(libelleDefinition(c({ valeur_haute: 5 })), '≤ 5 g');
  assert.equal(libelleDefinition(c({ valeur_basse: 25, valeur_haute: 38, grandeur: 'FIBRES_G' })), '25–38 g');
  assert.equal(libelleDefinition(c({ valeur_basse: 25 })), '≥ 25 g');
  assert.equal(libelleDefinition(c({ grandeur: 'PROTEINES_G', base_cible: 'PAR_KG', valeur_basse: 1.6, valeur_haute: 2 })), '1,6–2 g/kg');
  assert.equal(libelleDefinition(c({ grandeur: 'LIPIDES_G', base_cible: 'POURCENTAGE_ENERGIE', valeur_basse: 25, valeur_haute: 35 })), '25–35 % de l\'énergie');
  assert.match(libelleDefinition(c({ grandeur: 'ENERGIE_KCAL', forme_cible: 'VALEUR', valeur_cible: 2000 })), /^2\s?000 kcal$/);
});

test('cible effective (CA-16) : par kg, % de l\'énergie, variables manquantes', () => {
  const proteines = { grandeur: 'PROTEINES_G', forme_cible: 'PLAGE', base_cible: 'PAR_KG', valeur_basse: 1.6, valeur_haute: 2 };
  assert.equal(libelleEffective(proteines, { poidsKg: 75 }), '120–150 g');
  assert.equal(libelleEffective(proteines, {}), 'poids de référence manquant');
  const lipides = { grandeur: 'LIPIDES_G', forme_cible: 'PLAGE', base_cible: 'POURCENTAGE_ENERGIE', valeur_basse: 25, valeur_haute: 35 };
  assert.equal(libelleEffective(lipides, { energieKcal: 2000 }), '55,6–77,8 g');
  assert.equal(libelleEffective(lipides, { poidsKg: 75 }), 'cible d\'énergie manquante');
  const glucides = { grandeur: 'GLUCIDES_G', forme_cible: 'PLAGE', base_cible: 'POURCENTAGE_ENERGIE', valeur_basse: null, valeur_haute: 55 };
  assert.equal(cibleEffective(glucides, { energieKcal: 2000 }).haute, 275);
  const sel = { grandeur: 'SEL_G', forme_cible: 'PLAGE', base_cible: 'ABSOLUE', valeur_basse: null, valeur_haute: 5 };
  assert.equal(libelleEffective(sel, {}), '≤ 5 g');
});

test('poids de référence : valeur applicable et rétroactivité (RG-CIB-06)', () => {
  const h = [{ date_effet: '2026-11-01', poids_kg: 75 }, { date_effet: '2026-11-20', poids_kg: 73 }];
  assert.equal(poidsApplicable(h, '2026-10-31'), null);
  assert.equal(poidsApplicable(h, '2026-11-19').poids_kg, 75);
  assert.equal(poidsApplicable(h, '2026-11-20').poids_kg, 73);
  assert.equal(poidsApplicable(h, '2026-12-31').poids_kg, 73);
  assert.equal(dateEffetSuivante(h, '2026-11-01'), '2026-11-20');
  assert.equal(dateEffetSuivante(h, '2026-11-20'), null);
  assert.deepEqual(validerPoids('72,5', '2026-11-28'), { poids: 72.5 });
  assert.match(validerPoids('0', '2026-11-28').erreur, /strictement positif/);
  assert.match(validerPoids('abc', '2026-11-28').erreur, /strictement positif/);
  assert.match(validerPoids('70', '').erreur, /date/);
});
