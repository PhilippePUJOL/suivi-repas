import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  suggererPrisesACopier, copierElements, messageIgnores, suggererElements, suggererPortions,
  cleElement, clesDerniereprise, resumeElements, nomElement, TYPES_ELEMENT_SUPPORTES,
} from '../../shared/utils/suggestions.js';

const ali = (id, extra = {}) => ({ id, nom: `Aliment ${id}`, est_archive: false, ...extra });
const el = (id, g = 100, extra = {}) => ({
  type_element: 'ALIMENT', aliment_id: id, aliment: ali(id), mode_portion: 'GRAMMES', portion_grammes: g, ...extra,
});
let n = 0;
const prise = (jour, heure, typeId, elements, id = `p${++n}`) => ({
  id, type_prise_alimentaire_id: typeId, horodatage_prise: `2026-11-${jour}T${heure}:00Z`, elements,
});

test('RG-SUG-01 : 2 dernières prises du même type, prise en cours exclue', () => {
  const prises = [
    prise('10', '12:00', 'DEJ', [el('a')], 'p1'),
    prise('11', '12:00', 'DEJ', [el('b')], 'p2'),
    prise('12', '12:00', 'DEJ', [el('c')], 'p3'),
    prise('12', '19:00', 'DIN', [el('d')], 'p4'),
  ];
  assert.deepEqual(suggererPrisesACopier(prises, { typeId: 'DEJ' }).map((p) => p.id), ['p3', 'p2']);
  assert.deepEqual(suggererPrisesACopier(prises, { typeId: 'DEJ', exclureIdPrise: 'p3' }).map((p) => p.id), ['p2', 'p1']);
  assert.deepEqual(suggererPrisesACopier(prises, { typeId: 'PDJ' }), []);
  assert.deepEqual(suggererPrisesACopier(prises, { typeId: null }), []);
});

test('RG-SUG-01 : la copie ignore les éléments archivés ou supprimés et le signale', () => {
  const elements = [
    el('a', 150, { etat_aliment: 'CUIT', note_libre: 'poêlé' }),
    el('b', 10, { aliment: ali('b', { est_archive: true }) }),
    { type_element: 'ALIMENT', aliment_id: null, aliment: null, est_element_supprime: true, mode_portion: 'GRAMMES', portion_grammes: 5 },
    { type_element: 'RECETTE', recette_id: 'r1', recette: { id: 'r1', nom: 'Soupe', est_archive: false }, mode_portion: 'FRACTION', portion_numerateur: 1, portion_denominateur: 4 },
  ];
  const r = copierElements(elements);
  assert.equal(r.lignes.length, 2);
  assert.equal(r.archives, 1);
  assert.equal(r.supprimes, 1);
  assert.equal(r.message, "2 éléments archivés ou supprimés n'ont pas été copiés.");
  assert.equal(r.lignes[0].etat_aliment, 'CUIT');
  assert.equal(r.lignes[0].note_libre, 'poêlé');
  assert.equal(r.lignes[0].portion_grammes, 150);
  // la recette est conservée telle quelle (portion en part)
  assert.equal(r.lignes[1].type_element, 'RECETTE');
  assert.equal(r.lignes[1].portion_denominateur, 4);
});

test("messages d'éléments ignorés", () => {
  assert.equal(messageIgnores(0, 0), null);
  assert.equal(messageIgnores(1, 0), "1 élément archivé n'a pas été copié.");
  assert.equal(messageIgnores(0, 1), "1 élément supprimé n'a pas été copié.");
  assert.equal(messageIgnores(2, 0), "2 éléments archivés n'ont pas été copiés.");
});

const rec = (id, nom, extra = {}) => ({
  type_element: 'RECETTE', recette_id: id, recette: { id, nom, est_archive: false }, mode_portion: 'FRACTION', portion_numerateur: 1, portion_denominateur: 2, ...extra,
});
const ids = (s) => s.map((x) => x.aliment_id ?? x.recette_id ?? x.plat_prepare_id);
const REF = '2026-11-20';
const base = { typeId: 'DEJ', dateReference: REF };

test('RG-SUG-02 : 5 plus utilisés sur 30 jours, décroissant puis alphabétique ; fenêtre et type respectés', () => {
  const prises = [
    prise('01', '12:00', 'DEJ', [el('z')]), // hors fenêtre (> 30 jours)
    prise('05', '12:00', 'DEJ', [el('b'), el('c')]),
    prise('06', '12:00', 'DEJ', [el('b'), el('a'), el('d')]),
    prise('07', '12:00', 'DEJ', [el('b'), el('e'), el('f'), el('g')]),
    prise('08', '12:00', 'DEJ', [el('c'), el('a')]),
    prise('09', '12:00', 'DIN', [el('y'), el('y')]), // autre type
    prise('20', '12:00', 'DEJ', [el('x')]), // même jour que la prise : exclue
  ];
  // b ×3, a ×2, c ×2, puis égalité à 1 : d, e (f, g coupés par la limite de 5)
  assert.deepEqual(ids(suggererElements(prises, base)), ['b', 'a', 'c', 'd', 'e']);
  assert.deepEqual(suggererElements(prises, { ...base, typeId: 'PDJ' }), []);
  assert.deepEqual(suggererElements(prises, { typeId: null, dateReference: REF }), []);
});

test('RG-SUG-02 : une ligne répétée dans une même prise compte une fois ; aucun doublon', () => {
  const prises = [prise('05', '12:00', 'DEJ', [el('a'), el('a'), el('b')]), prise('06', '12:00', 'DEJ', [el('b')])];
  const s = suggererElements(prises, base);
  assert.deepEqual(ids(s), ['b', 'a']);
  assert.equal(new Set(s.map((x) => x.cle)).size, s.length);
});

test('RG-SUG-02 : recettes et plats préparés de la dernière prise antérieure du type, alphabétiques, après les 5 plus utilisés', () => {
  const prises = [
    prise('05', '12:00', 'DEJ', [el('a'), el('b'), el('c'), el('d'), el('e')]),
    prise('06', '12:00', 'DEJ', [el('a'), el('b'), el('c'), el('d'), el('e'), rec('r2', 'Tarte')]),
    prise('17', '12:00', 'DEJ', [el('f'), rec('r3', 'Soupe'), rec('r2', 'Tarte'), rec('r1', 'Quiche'),
      { type_element: 'PLAT_PREPARE', plat_prepare_id: 'p1', plat_prepare: { id: 'p1', nom: 'Lasagnes', est_archive: false }, mode_portion: 'FRACTION', portion_numerateur: 1, portion_denominateur: 1 }]),
    prise('19', '12:00', 'DIN', [rec('r9', 'Autre type')]),
    prise('20', '20:00', 'DEJ', [rec('r8', 'Même jour')]),
    prise('21', '12:00', 'DEJ', [rec('r7', 'Futur')]),
  ];
  const s = suggererElements(prises, base);
  // top 5 : a b c d e (2 prises chacun) ; puis recettes du 17 : Quiche, Soupe, Tarte (r2 ×2 → déjà ? non : 2 prises, égalité alpha)
  assert.deepEqual(ids(s).slice(0, 5), ['a', 'b', 'c', 'd', 'e']);
  assert.deepEqual(ids(s).slice(5), ['p1', 'r1', 'r3', 'r2']); // Lasagnes, Quiche, Soupe, Tarte
  assert.equal(new Set(s.map((x) => x.cle)).size, s.length);
});

test('RG-SUG-02 : mise en évidence des éléments de la dernière prise antérieure du type', () => {
  const prises = [
    prise('05', '12:00', 'DEJ', [el('a'), el('b')]),
    prise('06', '12:00', 'DEJ', [el('a'), el('c')]),
    prise('18', '12:00', 'DEJ', [el('c'), rec('r1', 'Soupe')]),
  ];
  const s = suggererElements(prises, base);
  assert.deepEqual(Object.fromEntries(s.map((x) => [x.aliment_id ?? x.recette_id, x.utilise_veille])),
    { a: false, b: false, c: true, r1: true });
  // à la date du 18, la dernière prise antérieure est celle du 06 : a et c sont « de la veille », b non
  const au18 = Object.fromEntries(suggererElements(prises, { ...base, dateReference: '2026-11-18' }).map((x) => [x.aliment_id, x.utilise_veille]));
  assert.deepEqual(au18, { a: true, b: false, c: true });
});

test('RG-SUG-02, RG-REF-06 : clés de la dernière prise antérieure du type (bases comprises)', () => {
  const prises = [
    prise('10', '12:00', 'DEJ', [el('huile'), el('a')]),
    prise('18', '12:00', 'DEJ', [el('beurre'), el('a')]),
    prise('19', '12:00', 'DIN', [el('x')]),
    prise('20', '12:00', 'DEJ', [el('z')]),
  ];
  assert.deepEqual([...clesDerniereprise(prises, base)].sort(), [cleElement(el('a')), cleElement(el('beurre'))].sort());
  assert.equal(clesDerniereprise(prises, { typeId: 'DEJ', dateReference: '2026-11-05' }).size, 0);
  assert.equal(clesDerniereprise(prises, { typeId: null, dateReference: REF }).size, 0);
});

test('RG-SUG-02, CA-07 : exclusion des éléments déjà présents, retour quand ils sont retirés', () => {
  const prises = [prise('05', '12:00', 'DEJ', [el('a'), el('b'), el('c')])];
  const present = new Set([cleElement(el('a'))]);
  assert.deepEqual(ids(suggererElements(prises, { ...base, dejaPresents: present })), ['b', 'c']);
  assert.deepEqual(ids(suggererElements(prises, { ...base, dejaPresents: new Set() })), ['a', 'b', 'c']);
});

test('RG-SUG-02 : bases courantes, archivés, supprimés, types non supportés et prise en cours exclus', () => {
  const prises = [
    prise('05', '12:00', 'DEJ', [
      el('a', 100, { aliment: ali('a', { est_archive: true }) }),
      el('b'), el('huile'), rec('r1', 'Soupe'),
      { type_element: 'ALIMENT', aliment_id: null, aliment: null, est_element_supprime: true, mode_portion: 'GRAMMES', portion_grammes: 1 },
    ], 'p1'),
    prise('06', '12:00', 'DEJ', [el('c')], 'p2'),
  ];
  assert.deepEqual(TYPES_ELEMENT_SUPPORTES, ['ALIMENT', 'RECETTE', 'PLAT_PREPARE']);
  const avecBases = { ...base, basesIds: new Set(['huile']) };
  assert.deepEqual(ids(suggererElements(prises, avecBases)), ['b', 'c', 'r1']);
  assert.deepEqual(ids(suggererElements(prises, { ...avecBases, typesSupportes: ['ALIMENT'] })), ['b', 'c']);
  assert.deepEqual(ids(suggererElements(prises, { ...avecBases, exclureIdPrise: 'p2' })), ['b', 'r1']);
  const archivee = [prise('05', '12:00', 'DEJ', [rec('r1', 'Soupe', { recette: { id: 'r1', nom: 'Soupe', est_archive: true } })])];
  assert.deepEqual(suggererElements(archivee, base), []);
});

test('RG-SUG-03 : 3 dernières + 2 plus fréquentes portions, 5 uniques', () => {
  const occ = [
    ['01', 50], ['02', 50], ['03', 50], ['04', 100], ['05', 100], ['06', 120], ['07', 200], ['08', 80],
  ].map(([j, g]) => ({ horodatage_prise: `2026-11-${j}T12:00:00Z`, mode_portion: 'GRAMMES', portion_grammes: g }));
  const s = suggererPortions(occ, { modes: ['GRAMMES'] });
  // dernières : 80, 200, 120 ; fréquentes : 50 (3), 100 (2)
  assert.deepEqual(s.map((p) => p.portion_grammes), [80, 200, 120, 50, 100]);
});

test('RG-SUG-03 : deux portions sont identiques si même mode et même valeur', () => {
  const occ = [
    { j: '01', m: 'GRAMMES', g: 100 }, { j: '02', m: 'GRAMMES', g: 100 }, { j: '03', m: 'FRACTION', n: 1, d: 4 },
    { j: '04', m: 'POURCENTAGE', p: 50 }, { j: '05', m: 'GRAMMES', g: 100 }, { j: '06', m: 'GRAMMES', g: 100 },
  ].map((o) => ({
    horodatage_prise: `2026-11-${o.j}T12:00:00Z`, mode_portion: o.m, portion_grammes: o.g,
    portion_pourcentage: o.p, portion_numerateur: o.n, portion_denominateur: o.d,
  }));
  assert.deepEqual(suggererPortions(occ).map((p) => p.mode_portion), ['GRAMMES', 'POURCENTAGE', 'FRACTION']);
  assert.equal(suggererPortions(occ, { modes: ['GRAMMES'] }).length, 1);
});

test('RG-SUG-03, CA-17 : base courante sans historique → grammage par défaut en premier', () => {
  const s = suggererPortions([], { modes: ['GRAMMES'], grammageDefaut: 10 });
  assert.equal(s.length, 1);
  assert.equal(s[0].portion_grammes, 10);
  assert.equal(s[0].parDefaut, true);
  assert.deepEqual(suggererPortions([], { modes: ['GRAMMES'] }), []);
  // avec historique, la dernière portion utilisée prime sur le défaut
  const occ = [{ horodatage_prise: '2026-11-01T12:00:00Z', mode_portion: 'GRAMMES', portion_grammes: 15 }];
  assert.equal(suggererPortions(occ, { modes: ['GRAMMES'], grammageDefaut: 10 })[0].portion_grammes, 15);
});

test('noms et résumés', () => {
  assert.equal(nomElement({ est_element_supprime: true, libelle_element_supprime: 'Pain' }), 'Pain');
  assert.equal(nomElement({ type_element: 'ALIMENT' }), 'Élément supprimé');
  assert.equal(resumeElements([el('a'), el('b'), el('c'), el('d'), el('e')]), 'Aliment a, Aliment b, Aliment c +2');
});
