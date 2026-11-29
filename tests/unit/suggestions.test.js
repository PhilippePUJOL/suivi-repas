import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  suggererPrisesACopier, copierElements, messageIgnores, suggererElements, suggererPortions,
  cleElement, resumeElements, nomElement, TYPES_ELEMENT_SUPPORTES,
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
    { type_element: 'RECETTE', recette_id: 'r1', recette: { id: 'r1', nom: 'Soupe', est_archive: false }, mode_portion: 'PART', portion_numerateur: 1, portion_denominateur: 4 },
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

test('RG-SUG-02 : 3 derniers + 2 plus fréquents, 5 uniques', () => {
  const prises = [
    prise('01', '12:00', 'DEJ', [el('a'), el('a')]),
    prise('02', '12:00', 'DEJ', [el('a'), el('b')]),
    prise('03', '12:00', 'DEJ', [el('b'), el('c')]),
    prise('04', '12:00', 'DEJ', [el('d')]),
    prise('05', '12:00', 'DEJ', [el('e')]),
    prise('06', '12:00', 'DEJ', [el('f')]),
    prise('06', '13:00', 'DIN', [el('z'), el('z'), el('z')]),
  ];
  const s = suggererElements(prises, { typeId: 'DEJ' });
  // derniers : f (06), e (05), d (04) ; fréquents : a (3), b (2)
  assert.deepEqual(s.map((x) => x.aliment_id), ['f', 'e', 'd', 'a', 'b']);
});

test('RG-SUG-02 : doublons entre les deux listes → complété par les plus fréquents suivants', () => {
  const prises = [
    prise('01', '12:00', 'DEJ', [el('c'), el('c'), el('d')]),
    prise('02', '12:00', 'DEJ', [el('a'), el('a'), el('a')]),
    prise('03', '12:00', 'DEJ', [el('b'), el('b')]),
    prise('04', '12:00', 'DEJ', [el('a')]),
    prise('05', '12:00', 'DEJ', [el('b')]),
    prise('06', '12:00', 'DEJ', [el('e')]),
  ];
  // derniers : e, b, a ; fréquents : a (4), b (3) déjà pris → suivants : c (2), d (1)
  const s = suggererElements(prises, { typeId: 'DEJ' });
  assert.deepEqual(s.map((x) => x.aliment_id), ['e', 'b', 'a', 'c', 'd']);
  assert.equal(new Set(s.map((x) => x.cle)).size, 5);
});

test('RG-SUG-02, CA-07 : exclusion des éléments déjà présents, retour quand ils sont retirés', () => {
  const prises = [prise('01', '12:00', 'DEJ', [el('a'), el('b'), el('c')])];
  const present = new Set([cleElement(el('a'))]);
  assert.deepEqual(suggererElements(prises, { typeId: 'DEJ', dejaPresents: present }).map((x) => x.aliment_id).sort(), ['b', 'c']);
  assert.deepEqual(suggererElements(prises, { typeId: 'DEJ', dejaPresents: new Set() }).map((x) => x.aliment_id).sort(), ['a', 'b', 'c']);
});

test('RG-SUG-02 : archivés, supprimés, types non supportés et prise en cours exclus', () => {
  const recette = { type_element: 'RECETTE', recette_id: 'r1', recette: { id: 'r1', nom: 'Soupe', est_archive: false }, mode_portion: 'PART', portion_numerateur: 1, portion_denominateur: 2 };
  const prises = [
    prise('01', '12:00', 'DEJ', [
      el('a', 100, { aliment: ali('a', { est_archive: true }) }),
      el('b'),
      recette,
      { type_element: 'ALIMENT', aliment_id: null, aliment: null, est_element_supprime: true, mode_portion: 'GRAMMES', portion_grammes: 1 },
    ], 'p1'),
    prise('02', '12:00', 'DEJ', [el('c')], 'p2'),
  ];
  assert.deepEqual(TYPES_ELEMENT_SUPPORTES, ['ALIMENT', 'RECETTE', 'PLAT_PREPARE']);
  const alimentsSeuls = { typeId: 'DEJ', typesSupportes: ['ALIMENT'] };
  assert.deepEqual(suggererElements(prises, alimentsSeuls).map((x) => x.aliment_id).sort(), ['b', 'c']);
  assert.deepEqual(suggererElements(prises, { ...alimentsSeuls, exclureIdPrise: 'p2' }).map((x) => x.aliment_id), ['b']);
  // par défaut, les recettes actives sont proposées ; une recette archivée ne l'est jamais
  assert.ok(suggererElements(prises, { typeId: 'DEJ' }).some((x) => x.cle === 'RECETTE:r1'));
  const archivee = [prise('13', '12:00', 'DEJ', [{ ...recette, recette: { id: 'r1', nom: 'Soupe', est_archive: true } }], 'p9')];
  assert.deepEqual(suggererElements(archivee, { typeId: 'DEJ' }), []);
  assert.deepEqual(suggererElements(prises, { typeId: null }), []);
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
    { j: '01', m: 'GRAMMES', g: 100 }, { j: '02', m: 'GRAMMES', g: 100 }, { j: '03', m: 'PART', n: 1, d: 4 },
    { j: '04', m: 'POURCENTAGE', p: 50 }, { j: '05', m: 'GRAMMES', g: 100 }, { j: '06', m: 'GRAMMES', g: 100 },
  ].map((o) => ({
    horodatage_prise: `2026-11-${o.j}T12:00:00Z`, mode_portion: o.m, portion_grammes: o.g,
    portion_pourcentage: o.p, portion_numerateur: o.n, portion_denominateur: o.d,
  }));
  assert.deepEqual(suggererPortions(occ).map((p) => p.mode_portion), ['GRAMMES', 'POURCENTAGE', 'PART']);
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
