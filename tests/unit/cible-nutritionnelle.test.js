import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  poidsApplicable, referenceEnergetique, cibleEffective, ciblesEffectivesDuJour, moyenneCiblesEffectives,
  positionner, ecartACible, nuanceEcart, ecartMoyenEnergie, formaterCompact, libelleCibleEffective, libellePosition, estHorsCible, sensPosition, echelleBarre, echelleBarreAvecCible,
} from '../../shared/utils/cible-nutritionnelle.js';
import {
  lundiDeLaSemaine, joursDeLaSemaine, septDerniersJours, agregatsParJour, agregatPeriode, repartitionParType,
} from '../../shared/utils/agregat-periode.js';

const plage = (grandeur, basse, haute, base = 'ABSOLUE') =>
  ({ grandeur, forme_cible: 'PLAGE', base_cible: base, valeur_cible: null, valeur_basse: basse, valeur_haute: haute });
const valeurCible = (grandeur, v) =>
  ({ grandeur, forme_cible: 'VALEUR', base_cible: 'ABSOLUE', valeur_cible: v, valeur_basse: null, valeur_haute: null });

const esp = (t) => t.replace(/[  ]/g, ' '); // séparateurs de milliers de Intl
const proche = (a, b, tolerance = 1e-9) => assert.ok(Math.abs(a - b) < tolerance, `${a} ≠ ${b}`);

test('poids applicable : date d\'effet la plus récente ≤ date, aucun avant la première (RG-CIB-06)', () => {
  const h = [{ date_effet: '2026-11-01', poids_kg: '75' }, { date_effet: '2026-11-20', poids_kg: 73 }];
  assert.equal(poidsApplicable(h, '2026-10-31'), null);
  assert.equal(poidsApplicable(h, '2026-11-01'), 75);
  assert.equal(poidsApplicable(h, '2026-11-19'), 75);
  assert.equal(poidsApplicable(h, '2026-11-20'), 73);
  assert.equal(poidsApplicable([], '2026-11-20'), null);
});

test('CA-16 : 75 kg × 1,6–2 g/kg = 120–150 g', () => {
  const c = cibleEffective(plage('PROTEINES_G', 1.6, 2, 'PAR_KG'), { poidsKg: 75 });
  assert.equal(c.calculable, true);
  proche(c.basse, 120);
  proche(c.haute, 150);
});

test('CA-16 : 2 000 kcal × 25–35 % de lipides = 55,6–77,8 g ; 8 % de saturés = 17,8 g', () => {
  const c = cibleEffective(plage('LIPIDES_G', 25, 35, 'POURCENTAGE_ENERGIE'), { referenceEnergie: 2000 });
  proche(c.basse, 2000 * 0.25 / 9);
  assert.equal(formaterCompact('lipides_g', c.basse), '55,6');
  assert.equal(formaterCompact('lipides_g', c.haute), '77,8');
  const ags = cibleEffective(plage('ACIDES_GRAS_SATURES_G', null, 8, 'POURCENTAGE_ENERGIE'), { referenceEnergie: 2000 });
  assert.equal(ags.basse, null);
  assert.equal(formaterCompact('acides_gras_satures_g', ags.haute), '17,8');
  // glucides, sucres, protéines : 4 kcal/g
  const gl = cibleEffective(plage('GLUCIDES_G', 35, 55, 'POURCENTAGE_ENERGIE'), { referenceEnergie: 2000 });
  proche(gl.basse, 175);
  proche(gl.haute, 275);
});

test('cible relative non calculable : poids ou énergie manquants (RG-CIB-04)', () => {
  const kg = cibleEffective(plage('PROTEINES_G', 1.6, 2, 'PAR_KG'), { poidsKg: null });
  assert.deepEqual([kg.calculable, kg.motif], [false, 'POIDS_MANQUANT']);
  const pct = cibleEffective(plage('LIPIDES_G', 25, 35, 'POURCENTAGE_ENERGIE'), {});
  assert.deepEqual([pct.calculable, pct.motif], [false, 'ENERGIE_MANQUANTE']);
  assert.equal(positionner(50, pct), null);
  assert.equal(positionner(50, undefined), null);
});

test('référence énergétique = cible d\'énergie + calories actives (RG-ACT-03)', () => {
  assert.equal(referenceEnergetique([valeurCible('ENERGIE_KCAL', 2000)]), 2000);
  assert.equal(referenceEnergetique([valeurCible('ENERGIE_KCAL', 1706)], 135), 1841);
  assert.equal(referenceEnergetique([plage('FIBRES_G', 25, 38)]), null);
  assert.equal(referenceEnergetique([plage('FIBRES_G', 25, 38)], 300), null);
});

test('calories actives : cible d\'énergie et cibles en % de l\'énergie du jour', () => {
  const cibles = [valeurCible('ENERGIE_KCAL', 1706), plage('GLUCIDES_G', 35, 55, 'POURCENTAGE_ENERGIE')];
  const sans = ciblesEffectivesDuJour(cibles, [], '2026-11-29');
  const avec = ciblesEffectivesDuJour(cibles, [], '2026-11-29', 135);
  assert.equal(sans.energie_kcal.valeur, 1706);
  assert.equal(avec.energie_kcal.valeur, 1841);
  proche(sans.glucides_g.basse, 1706 * 0.35 / 4);
  proche(avec.glucides_g.basse, 1841 * 0.35 / 4);
});

test('cibles effectives d\'une journée selon le poids applicable à la date', () => {
  const cibles = [valeurCible('ENERGIE_KCAL', 2000), plage('PROTEINES_G', 1.6, 2, 'PAR_KG')];
  const poids = [{ date_effet: '2026-11-01', poids_kg: 75 }, { date_effet: '2026-11-20', poids_kg: 73 }];
  proche(ciblesEffectivesDuJour(cibles, poids, '2026-11-10').proteines_g.basse, 120);
  proche(ciblesEffectivesDuJour(cibles, poids, '2026-11-20').proteines_g.basse, 1.6 * 73);
  assert.equal(ciblesEffectivesDuJour(cibles, poids, '2026-10-01').proteines_g.calculable, false);
  assert.equal(ciblesEffectivesDuJour(cibles, poids, '2026-11-10').energie_kcal.valeur, 2000);
});

test('CA-16 : fibres 25–38 g, 22,4 g → sous la plage de 2,6 g ; 38 g → dans la plage', () => {
  const cible = cibleEffective(plage('FIBRES_G', 25, 38), {});
  const sous = positionner(22.4, cible);
  assert.equal(sous.position, 'SOUS');
  assert.equal(libellePosition('fibres_g', sous), 'Sous la plage de 2,6 g');
  assert.equal(estHorsCible(sous), true);
  const dans = positionner(38, cible);
  assert.equal(dans.position, 'DANS');
  assert.equal(dans.ecart, 0);
  assert.equal(libellePosition('fibres_g', dans), 'Dans la plage');
  assert.equal(positionner(25, cible).position, 'DANS'); // bornes incluses
  const dessus = positionner(39.2, cible);
  assert.equal(libellePosition('fibres_g', dessus), 'Au-dessus de la plage de 1,2 g');
});

test('plage ouverte : sel ≤ 5 g, glucides ≥ ; écart à la borne la plus proche', () => {
  const sel = cibleEffective(plage('SEL_G', null, 5), {});
  assert.equal(positionner(0, sel).position, 'DANS');
  assert.equal(positionner(4.8, sel).position, 'DANS');
  assert.equal(positionner(6, sel).position, 'AU_DESSUS');
  assert.equal(libelleCibleEffective(sel), '≤ 5 g');
  const min = cibleEffective(plage('FIBRES_G', 25, null), {});
  assert.equal(positionner(100, min).position, 'DANS');
  assert.equal(libelleCibleEffective(min), '≥ 25 g');
  assert.equal(libelleCibleEffective(cibleEffective(plage('FIBRES_G', 25, 38), {})), '25–38 g');
});

test('CA-16 : valeur cible d\'énergie 2 000 kcal, 1 850 kcal → −150 kcal', () => {
  const cible = cibleEffective(valeurCible('ENERGIE_KCAL', 2000), {});
  const p = positionner(1850, cible);
  assert.equal(p.position, 'SOUS'); // hors de la zone ± 100 kcal
  assert.equal(p.ecart, -150);
  assert.equal(libellePosition('energie_kcal', p), '−150 kcal par rapport à la cible');
  assert.equal(libellePosition('energie_kcal', positionner(2100, cible)), '+100 kcal par rapport à la cible, dans la cible');
  assert.equal(positionner(2100, cible).position, 'DANS'); // borne incluse
  assert.equal(positionner(1900, cible).position, 'DANS');
  assert.equal(positionner(2101, cible).position, 'AU_DESSUS');
  assert.equal(positionner(2000, cible).ecart, 0);
  assert.equal(esp(libelleCibleEffective(cible)), '2 000 kcal');
  assert.equal(ecartACible(1850, cible), -150);
  assert.equal(ecartACible(1850, undefined), null);
});

test('écart d\'une plage : 0 dans la plage, borne la plus proche en dehors (graphique 7 jours)', () => {
  const cible = cibleEffective(plage('FIBRES_G', 25, 38), {});
  assert.equal(ecartACible(30, cible), 0);
  proche(ecartACible(20, cible), -5);
  proche(ecartACible(40, cible), 2);
});

test('moyenne des cibles effectives des jours avec prises (RG-CIB-03)', () => {
  const cibles = [plage('PROTEINES_G', 1.6, 2, 'PAR_KG')];
  const poids = [{ date_effet: '2026-11-10', poids_kg: 70 }, { date_effet: '2026-11-12', poids_kg: 80 }];
  const jours = ['2026-11-09', '2026-11-10', '2026-11-12'].map((d) => ciblesEffectivesDuJour(cibles, poids, d).proteines_g);
  const m = moyenneCiblesEffectives(jours); // le 9 est antérieur au premier poids : ignoré
  assert.equal(m.nbJoursCible, 2);
  proche(m.basse, (1.6 * 70 + 1.6 * 80) / 2);
  proche(m.haute, (2 * 70 + 2 * 80) / 2);
  const aucun = moyenneCiblesEffectives([jours[0]]);
  assert.equal(aucun.calculable, false);
  assert.equal(moyenneCiblesEffectives([]), null);
});

test('formatage compact et échelle de barre', () => {
  assert.equal(formaterCompact('proteines_g', 110), '110');
  assert.equal(formaterCompact('proteines_g', 22.4), '22,4');
  assert.equal(esp(formaterCompact('energie_kcal', 1850.4)), '1 850');
  assert.equal(formaterCompact('fibres_g', null), '—');
  assert.equal(echelleBarre([100, null, 150]), 180);
  assert.equal(echelleBarre([]), 1);
});

test('échelle avec cible : marge de 20 % sur les repères, puis la valeur au bord droit', () => {
  assert.equal(echelleBarreAvecCible([100], [80, 150]), 180); // sous la marge : inchangé
  assert.equal(echelleBarreAvecCible([180], [80, 150]), 180); // valeur au bord : continuité
  assert.equal(echelleBarreAvecCible([300], [80, 150]), 300); // dépassement : valeur pleinement à droite
  assert.equal(echelleBarreAvecCible([null], []), 1);
});

// ---------- Périodes et agrégats

test('semaine calendaire du lundi au dimanche', () => {
  assert.equal(lundiDeLaSemaine('2026-11-28'), '2026-11-23'); // samedi
  assert.equal(lundiDeLaSemaine('2026-11-29'), '2026-11-23'); // dimanche
  assert.equal(lundiDeLaSemaine('2026-11-23'), '2026-11-23'); // lundi
  assert.deepEqual(joursDeLaSemaine('2026-11-25'), ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29']);
  assert.deepEqual(septDerniersJours('2026-11-28'), ['2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28']);
});

const aliment = (kcal, prot = 0) => ({
  est_cuisinable: false, rendement_cuisson: null, energie_kcal: kcal, glucides_g: 0, sucres_g: 0, lipides_g: 0,
  acides_gras_satures_g: 0, proteines_g: prot, fibres_g: 0, sel_g: 0, statut_evaluation: 'EVALUE', est_non_evalue_manuel: false,
});
const prise = (date, grammes, a = aliment(100, 10), type = { id: 't1', libelle: 'Déjeuner', icone: '🍽️' }) => ({
  date_locale: date, type_prise_alimentaire: type, type_prise_alimentaire_id: type.id,
  elements: [{ type_element: 'ALIMENT', aliment: a, etat_aliment: null, mode_portion: 'GRAMMES', portion_grammes: grammes }],
});

test('moyenne journalière sur les seuls jours avec prises ; jours sans prise non positionnés', () => {
  const jours = agregatsParJour([prise('2026-11-23', 200), prise('2026-11-23', 100), prise('2026-11-25', 100)], joursDeLaSemaine('2026-11-25'));
  assert.equal(jours[0].nbPrises, 2);
  assert.equal(jours[1].nbPrises, 0);
  assert.equal(jours[1].agregat.valeurs.energie_kcal, 0);
  const p = agregatPeriode(jours);
  assert.equal(p.nbJoursAvecPrises, 2);
  assert.equal(p.total.valeurs.energie_kcal, 400);
  assert.equal(p.moyenne.energie_kcal, 200);
  assert.equal(p.moyenne.proteines_g, 20);
  const vide = agregatPeriode(agregatsParJour([], joursDeLaSemaine('2026-11-25')));
  assert.equal(vide.moyenne, null);
  assert.equal(vide.nbJoursAvecPrises, 0);
});

test('l\'incomplétude d\'un jour remonte à la période (F-DASH-04)', () => {
  const nonEvalue = { ...aliment(0), statut_evaluation: 'NON_EVALUE', est_non_evalue_manuel: true };
  const jours = agregatsParJour([prise('2026-11-23', 100), prise('2026-11-24', 100, nonEvalue)], ['2026-11-23', '2026-11-24']);
  assert.equal(jours[0].agregat.estIncomplet, false);
  assert.equal(jours[1].agregat.estIncomplet, true);
  assert.equal(agregatPeriode(jours).estIncomplet, true);
});

test('CA-18 : 12,345 g de protéines aux 100 g à 150 g = 18,5 g, sans arrondi intermédiaire', () => {
  const jours = agregatsParJour([prise('2026-11-23', 150, aliment(0, 12.345))], ['2026-11-23']);
  const v = jours[0].agregat.valeurs.proteines_g;
  proche(v, 18.5175);
  assert.equal(formaterCompact('proteines_g', v), '18,5');
});

test('répartition de l\'énergie par type de prise', () => {
  const diner = { id: 't2', libelle: 'Dîner', icone: '🌙' };
  const r = repartitionParType([prise('2026-11-23', 100), prise('2026-11-23', 300, aliment(100), diner), prise('2026-11-23', 100)]);
  assert.deepEqual(r.map((x) => [x.libelle, x.energie_kcal]), [['Déjeuner', 200], ['Dîner', 300]]);
});

test('indicateurPosition : ✓ / ↑ / ↓ seuls, sans écart chiffré', async () => {
  const { indicateurPosition } = await import('../../shared/utils/cible-nutritionnelle.js');
  const plage = { calculable: true, forme: 'PLAGE', grandeur: 'fibres_g', basse: 25, haute: 38 };
  const resume = (i) => i && { symbole: i.symbole, hors: i.hors };
  assert.deepEqual(resume(indicateurPosition('fibres_g', positionner(22.4, plage))), { symbole: '↓', hors: true });
  assert.deepEqual(resume(indicateurPosition('fibres_g', positionner(40, plage))), { symbole: '↑', hors: true });
  assert.deepEqual(resume(indicateurPosition('fibres_g', positionner(30, plage))), { symbole: '✓', hors: false });
  assert.equal(indicateurPosition('fibres_g', positionner(22.4, plage)).ecart, undefined);
  const valeur = { calculable: true, forme: 'VALEUR', grandeur: 'energie_kcal', valeur: 2000 };
  assert.equal(indicateurPosition('energie_kcal', positionner(1850, valeur)).symbole, '↓');
  assert.equal(indicateurPosition('energie_kcal', positionner(2150, valeur)).symbole, '↑');
  assert.equal(indicateurPosition('energie_kcal', positionner(2080, valeur)).symbole, '✓'); // zone ± 100 kcal
  assert.equal(indicateurPosition('energie_kcal', positionner(2000, valeur)).symbole, '✓');
  assert.equal(sensPosition(positionner(2150, valeur)), 'surplus');
  assert.equal(sensPosition(positionner(1850, valeur)), 'deficit');
  assert.equal(sensPosition(null), null);
  assert.equal(indicateurPosition('fibres_g', null), null);
});

test('libelleEnergieSurCible : « consommé / cible »', async () => {
  const { libelleEnergieSurCible } = await import('../../shared/utils/cible-nutritionnelle.js');
  const cible = { calculable: true, forme: 'VALEUR', grandeur: 'energie_kcal', valeur: 1841 };
  assert.equal(libelleEnergieSurCible(1214.4, cible).replace(/\s/g, ' '), '1 214 / 1 841 kcal');
  assert.equal(libelleEnergieSurCible(1214.4, null).replace(/\s/g, ' '), '1 214 kcal');
});

test('nuance du graphique d\'écart : vert jusqu\'à 100 kcal, puis 3 niveaux par sens (300 / 500 kcal inclus)', () => {
  assert.equal(nuanceEcart(null), null);
  assert.deepEqual(nuanceEcart(0), { sens: 'cible', niveau: 1 });
  assert.deepEqual(nuanceEcart(100), { sens: 'cible', niveau: 1 });
  assert.deepEqual(nuanceEcart(-100), { sens: 'cible', niveau: 1 });
  assert.deepEqual(nuanceEcart(100.4), { sens: 'positif', niveau: 2 });
  assert.deepEqual(nuanceEcart(-300), { sens: 'negatif', niveau: 2 });
  assert.deepEqual(nuanceEcart(301), { sens: 'positif', niveau: 3 });
  assert.deepEqual(nuanceEcart(-500), { sens: 'negatif', niveau: 3 });
  assert.deepEqual(nuanceEcart(-501), { sens: 'negatif', niveau: 4 });
});

test('écart moyen énergie consommée − dépense énergétique : seuls les jours où les deux sont connues', () => {
  const v = (valeur) => ({ calculable: true, forme: 'VALEUR', valeur });
  const s = ecartMoyenEnergie([
    { energie: 1850, nbPrises: 3, cible: v(2150) },
    { energie: 2100, nbPrises: 2, cible: v(2000) },
    { energie: 0, nbPrises: 0, cible: v(2000) },                 // aucune prise : exclu
    { energie: 1500, nbPrises: 1, cible: { calculable: false } }, // dépense inconnue : exclu
    { energie: 1700, nbPrises: 1, cible: { calculable: true, forme: 'PLAGE', basse: 1800, haute: 2200 } }, // plage : exclu
  ]);
  assert.deepEqual(s, { ecart: -100, nbJours: 2 });
  assert.deepEqual(nuanceEcart(s.ecart), { sens: 'cible', niveau: 1 });
  // CA-22 : +80 (2 080 / 2 000) et −300 (1 850 / 2 150) → −110 kcal/j, bleu normal
  const ca22 = ecartMoyenEnergie([
    { energie: 2080, nbPrises: 2, cible: v(2000) },
    { energie: 1850, nbPrises: 3, cible: v(2150) },
    { energie: 0, nbPrises: 0, cible: v(2000) },
  ]);
  assert.deepEqual(ca22, { ecart: -110, nbJours: 2 });
  assert.deepEqual(nuanceEcart(ca22.ecart), { sens: 'negatif', niveau: 2 });
  assert.equal(ecartMoyenEnergie([{ energie: 1000, nbPrises: 0, cible: v(2000) }]), null);
});
