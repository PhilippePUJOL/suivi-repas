import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  valeursPour100g, erreurRecette, chargeRecette, resumeRecette, erreurPlat, resumePlat, phraseUsage, valeursParPart, choixAffichage,
} from '../../shared/utils/recette-referentiel.js';

const complet = { energie_kcal: 100, glucides_g: 10, sucres_g: 1, lipides_g: 1, acides_gras_satures_g: 0.1, proteines_g: 3, fibres_g: 2, sel_g: 0, index_glycemique: 50 };
const riz = { id: 'riz', nom: 'Riz', ...complet, energie_kcal: 350, est_cuisinable: true, rendement_cuisson: 2.5 };
const huile = { id: 'huile', nom: 'Huile', ...complet, energie_kcal: 900, est_cuisinable: false };
const farine = { id: 'farine', nom: 'Farine', est_cuisinable: false, energie_kcal: 364 };

test('RG-REC-01 : valeurs d\'une recette, aux 100 g seulement si le poids total net est renseigné', () => {
  const lignes = [
    { aliment: riz, etat_aliment: 'CUIT', poids_g: 150 }, // 60 g crus → 210 kcal (CA-04)
    { aliment: huile, etat_aliment: null, poids_g: 10 }, // 90 kcal
  ];
  const sans = resumeRecette({ poidsTotalNet: null, lignes });
  assert.equal(Math.round(sans.valeurs.energie_kcal), 300);
  assert.equal(sans.valeursPour100g, null);
  assert.equal(sans.partiellementEvalue, false);
  assert.deepEqual(sans.enCause, []);
  const avec = resumeRecette({ poidsTotalNet: 200, lignes });
  assert.equal(Math.round(avec.valeursPour100g.energie_kcal), 150);
  assert.equal(valeursPour100g(avec.valeurs, 0), null);
});

test('RG-CAL-05 : recette partiellement évaluée (aliment non évalué, rendement manquant, élément supprimé)', () => {
  const sansRendement = { ...riz, rendement_cuisson: null };
  const r = resumeRecette({
    poidsTotalNet: null,
    lignes: [
      { aliment: farine, poids_g: 100 },
      { aliment: sansRendement, etat_aliment: 'CUIT', poids_g: 100 },
      { aliment: null, est_element_supprime: true, poids_g: 20 },
      { aliment: huile, poids_g: 10 },
    ],
  });
  assert.equal(r.partiellementEvalue, true);
  assert.deepEqual(r.enCause.map((c) => c.nom), ['Farine', 'Riz', 'Élément supprimé']);
  assert.match(r.enCause[0].motif, /manque/);
  assert.equal(r.enCause[1].motif, 'rendement de cuisson manquant');
  // 364 kcal/100 g de farine non évaluée : valeurs manquantes comptées pour 0 sauf l'énergie renseignée.
  assert.equal(Math.round(r.valeurs.energie_kcal), Math.round(364 + 90));
});

test('erreurRecette : nom, poids, état à la pesée obligatoire, doublons permis', () => {
  const ok = [{ aliment: huile, poids_g: 10 }, { aliment: huile, poids_g: 10 }];
  assert.equal(erreurRecette({ nom: 'Gâteau', poidsTotalNet: null, lignes: ok }), null);
  assert.match(erreurRecette({ nom: ' ', poidsTotalNet: null, lignes: ok }), /nom/);
  assert.match(erreurRecette({ nom: 'G', poidsTotalNet: null, lignes: [] }), /au moins un aliment/);
  assert.match(erreurRecette({ nom: 'G', poidsTotalNet: 0, lignes: ok }), /poids total net/);
  assert.match(erreurRecette({ nom: 'G', poidsTotalNet: NaN, lignes: ok }), /poids total net/);
  assert.match(erreurRecette({ nom: 'G', poidsTotalNet: null, lignes: [{ aliment: huile, poids_g: 0 }] }), /poids en grammes/);
  assert.match(erreurRecette({ nom: 'G', poidsTotalNet: null, lignes: [{ aliment: huile, poids_g: null }] }), /poids en grammes/);
  assert.match(erreurRecette({ nom: 'G', poidsTotalNet: null, lignes: [{ aliment: riz, poids_g: 50, etat_aliment: null }] }), /cru ou cuit/);
  assert.equal(erreurRecette({ nom: 'G', poidsTotalNet: 300, lignes: [{ aliment: riz, poids_g: 50, etat_aliment: 'CRU' }] }), null);
});

test('chargeRecette : état conservé pour un aliment cuisinable seulement, ligne supprimée sans aliment', () => {
  const c = chargeRecette({
    id: 'r1', mandantId: 'm1', nom: ' Riz gras ', poidsTotalNet: 400,
    lignes: [
      { aliment: riz, etat_aliment: 'CUIT', poids_g: 200 },
      { aliment: huile, etat_aliment: 'CRU', poids_g: 10 },
      { aliment: null, est_element_supprime: true, poids_g: 5 },
    ],
  });
  assert.deepEqual(c.recette, { id: 'r1', mandant_id: 'm1', nom: 'Riz gras', poids_total_net_g: 400, nombre_parts: null });
  assert.deepEqual(c.compositions, [
    { aliment_id: 'riz', etat_aliment: 'CUIT', poids_g: 200, est_element_supprime: false },
    { aliment_id: 'huile', etat_aliment: null, poids_g: 10, est_element_supprime: false },
    { aliment_id: null, etat_aliment: null, poids_g: 5, est_element_supprime: true },
  ]);
});

test('RG-REC-02 : validation du plat préparé (poids total obligatoire aux 100 g)', () => {
  const v = { energie_kcal: 150, glucides_g: null };
  assert.equal(erreurPlat({ nom: 'Lasagnes', baseValeurs: 'PLAT_ENTIER', poidsTotal: null, valeurs: v }), null);
  assert.equal(erreurPlat({ nom: 'Lasagnes', baseValeurs: 'PAR_100G', poidsTotal: 400, valeurs: v }), null);
  assert.match(erreurPlat({ nom: 'Lasagnes', baseValeurs: 'PAR_100G', poidsTotal: null, valeurs: v }), /obligatoire/);
  assert.match(erreurPlat({ nom: '', baseValeurs: 'PLAT_ENTIER', poidsTotal: null, valeurs: v }), /nom/);
  assert.match(erreurPlat({ nom: 'L', baseValeurs: null, poidsTotal: null, valeurs: v }), /aux 100 g ou pour le plat entier/);
  assert.match(erreurPlat({ nom: 'L', baseValeurs: 'PLAT_ENTIER', poidsTotal: -1, valeurs: v }), /strictement positif/);
  assert.match(erreurPlat({ nom: 'L', baseValeurs: 'PLAT_ENTIER', poidsTotal: null, valeurs: { fibres_g: -2 } }), /Fibres/);
  assert.match(erreurPlat({ nom: 'L', baseValeurs: 'PLAT_ENTIER', poidsTotal: null, valeurs: { sel_g: NaN } }), /Sel/);
});

test('RG-REC-02 : valeurs du plat entier et aux 100 g, grandeurs manquantes', () => {
  const aux100 = resumePlat({ baseValeurs: 'PAR_100G', poidsTotal: 400, valeurs: { energie_kcal: 150, glucides_g: 15 } });
  assert.equal(aux100.valeurs.energie_kcal, 600);
  assert.equal(aux100.valeursPour100g.energie_kcal, 150);
  assert.equal(aux100.partiellementEvalue, true);
  assert.equal(aux100.manquantes.length, 6);
  const entier = resumePlat({ baseValeurs: 'PLAT_ENTIER', poidsTotal: null, valeurs: { energie_kcal: 800 } });
  assert.equal(entier.valeurs.energie_kcal, 800);
  assert.equal(entier.valeursPour100g, null);
  const complet8 = Object.fromEntries(['energie_kcal', 'glucides_g', 'sucres_g', 'lipides_g', 'acides_gras_satures_g', 'proteines_g', 'fibres_g', 'sel_g'].map((g) => [g, 0]));
  assert.equal(resumePlat({ baseValeurs: 'PLAT_ENTIER', poidsTotal: null, valeurs: complet8 }).partiellementEvalue, false);
});

test('RG-SUP-01 : phrase de décompte d\'usage', () => {
  assert.equal(phraseUsage('recette', { prises: 0, recettes: 0 }), null);
  assert.equal(phraseUsage('recette', { prises: 1 }), 'Cette recette est utilisée dans 1 prise alimentaire.');
  assert.equal(phraseUsage('plat', { prises: 12 }), 'Ce plat préparé est utilisé dans 12 prises alimentaires.');
});

test('RG-REC-06, CA-33 : valeurs par part, choix d\'affichage et plat aux 100 g', () => {
  assert.equal(valeursParPart({ energie_kcal: 1600 }, null), null);
  assert.equal(valeursParPart({ energie_kcal: 1600 }, 0), null);
  assert.equal(valeursParPart({ energie_kcal: 1600 }, 8).energie_kcal, 200);
  assert.deepEqual(choixAffichage({ nombreParts: 8, poidsTotal: 1000 }), { choix: ['ENTIERE', 'PAR_PART', 'PAR_100G'], defaut: 'PAR_PART', controle: true });
  assert.deepEqual(choixAffichage({ nombreParts: null, poidsTotal: 1000 }), { choix: ['ENTIERE', 'PAR_100G'], defaut: 'ENTIERE', controle: true });
  assert.deepEqual(choixAffichage({ nombreParts: 4, poidsTotal: null }), { choix: ['ENTIERE', 'PAR_PART'], defaut: 'PAR_PART', controle: true });
  assert.equal(choixAffichage({ nombreParts: null, poidsTotal: null }).controle, false);
  // plat saisi à 120 kcal aux 100 g, 500 g, 4 parts : 600 kcal entier, 150 kcal par part
  const plat = resumePlat({ baseValeurs: 'PAR_100G', poidsTotal: 500, nombreParts: 4, valeurs: { energie_kcal: 120, glucides_g: 10, sucres_g: 1, lipides_g: 2, acides_gras_satures_g: 1, proteines_g: 5, fibres_g: 1, sel_g: 0.5 } });
  assert.equal(plat.valeurs.energie_kcal, 600);
  assert.equal(plat.valeursParPart.energie_kcal, 150);
  assert.equal(resumePlat({ baseValeurs: 'PLAT_ENTIER', poidsTotal: null, valeurs: { energie_kcal: 600 } }).valeursParPart, null);
});

test('RG-REC-05 : nombre de parts refusé s\'il n\'est pas un entier > 0 ; transmis à la RPC', () => {
  const lignes = [{ aliment: huile, poids_g: 100 }];
  assert.equal(erreurRecette({ nom: 'G', nombreParts: null, lignes }), null);
  assert.equal(erreurRecette({ nom: 'G', nombreParts: 8, lignes }), null);
  for (const n of [0, -1, 2.5, NaN]) assert.ok(erreurRecette({ nom: 'G', nombreParts: n, lignes }), String(n));
  assert.ok(erreurPlat({ nom: 'P', baseValeurs: 'PLAT_ENTIER', nombreParts: 0, valeurs: {} }));
  assert.equal(chargeRecette({ mandantId: 'm', nom: 'G', poidsTotalNet: null, nombreParts: 8, lignes }).recette.nombre_parts, 8);
  assert.equal(resumeRecette({ poidsTotalNet: 1000, nombreParts: 8, lignes }).valeursParPart.energie_kcal, resumeRecette({ poidsTotalNet: 1000, lignes }).valeurs.energie_kcal / 8);
});
