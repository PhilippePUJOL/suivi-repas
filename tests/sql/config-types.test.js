// Chantier A1 — RPC de gestion des types de prise alimentaire (PGlite).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { creerBase, enTantQue, idMandant } from './base-locale.js';

const ALICE = '11111111-1111-1111-1111-111111111111';
const BOB = '22222222-2222-2222-2222-222222222222';
let db, REAL;

const types = async (uid = ALICE) => (await db.query(
  `select id, libelle, priorite, est_archive, est_type_par_defaut from public.types_prise_alimentaire
    where user_id = $1 and mandant_id = $2 order by est_archive, priorite`, [uid, REAL])).rows;
const appeler = (uid, sql, params) => enTantQue(db, uid, () => db.query(sql, params));

before(async () => {
  db = await creerBase();
  REAL = await idMandant(db, 'REAL');
  await db.query(`insert into public.utilisateurs_autorises (email, mandant_id) values ('alice@exemple.fr', $1), ('bob@exemple.fr', $1)`, [REAL]);
  await db.query(`insert into auth.users (id, email) values ($1, 'alice@exemple.fr'), ($2, 'bob@exemple.fr')`, [ALICE, BOB]);
});

test('réordonnancement atomique : priorités renumérotées 1..n et uniques', async () => {
  const avant = await types();
  const ordre = avant.map((t) => t.id).reverse();
  await appeler(ALICE, 'select public.reordonner_types_prise_alimentaire($1, $2::uuid[])', [REAL, ordre]);
  const apres = await types();
  assert.deepEqual(apres.map((t) => t.id), ordre);
  assert.deepEqual(apres.map((t) => t.priorite), [1, 2, 3, 4, 5, 6, 7]);
});

test('réordonnancement refusé si la liste est incomplète ou contient un inconnu, sans rien modifier', async () => {
  const avant = await types();
  await assert.rejects(appeler(ALICE, 'select public.reordonner_types_prise_alimentaire($1, $2::uuid[])',
    [REAL, avant.slice(1).map((t) => t.id)]), /a changé/);
  await assert.rejects(appeler(ALICE, 'select public.reordonner_types_prise_alimentaire($1, $2::uuid[])',
    [REAL, [...avant.map((t) => t.id).slice(1), BOB]]), /a changé/);
  assert.deepEqual(await types(), avant);
});

test('un autre utilisateur ne peut pas réordonner les types d\'Alice', async () => {
  const ids = (await types()).map((t) => t.id);
  await assert.rejects(appeler(BOB, 'select public.reordonner_types_prise_alimentaire($1, $2::uuid[])', [REAL, ids]), /a changé/);
});

test('création : priorité la plus basse ; libellé vide et fenêtre nulle refusés', async () => {
  const r = await appeler(ALICE, `select public.creer_type_prise_alimentaire($1, ' Brunch ', '🥐', '10:00', '12:00') id`, [REAL]);
  const t = (await types()).find((x) => x.id === r.rows[0].id);
  assert.equal(t.priorite, 8);
  assert.equal(t.libelle, 'Brunch');
  await assert.rejects(appeler(ALICE, `select public.creer_type_prise_alimentaire($1, 'X', '🥐', '10:00', '10:00')`, [REAL]), /différentes/);
  await assert.rejects(appeler(ALICE, `select public.creer_type_prise_alimentaire($1, '  ', '🥐', '10:00', '11:00')`, [REAL]), /check/);
});

test('archivage puis restauration : retour avec la priorité la plus basse', async () => {
  const t = (await types()).find((x) => !x.est_type_par_defaut && x.priorite === 2);
  await appeler(ALICE, 'update public.types_prise_alimentaire set est_archive = true where id = $1', [t.id]);
  await appeler(ALICE, 'select public.restaurer_type_prise_alimentaire($1, $2)', [REAL, t.id]);
  const apres = await types();
  const restaure = apres.find((x) => x.id === t.id);
  assert.equal(restaure.est_archive, false);
  assert.equal(restaure.priorite, Math.max(...apres.filter((x) => x.id !== t.id).map((x) => x.priorite)) + 1);
  await assert.rejects(appeler(ALICE, 'select public.restaurer_type_prise_alimentaire($1, $2)', [REAL, t.id]), /introuvable ou déjà actif/);
});

test('désignation du type par défaut : un seul à la fois, jamais un type archivé', async () => {
  const [a, b] = (await types()).filter((x) => !x.est_type_par_defaut);
  await appeler(ALICE, 'select public.designer_type_par_defaut($1, $2)', [REAL, a.id]);
  const defauts = (await types()).filter((x) => x.est_type_par_defaut);
  assert.deepEqual(defauts.map((x) => x.id), [a.id]);
  await appeler(ALICE, 'update public.types_prise_alimentaire set est_archive = true where id = $1', [b.id]);
  await assert.rejects(appeler(ALICE, 'select public.designer_type_par_defaut($1, $2)', [REAL, b.id]), /type actif/);
  // Le type par défaut ne peut être ni archivé ni supprimé (RG-TMP-07).
  await assert.rejects(appeler(ALICE, 'update public.types_prise_alimentaire set est_archive = true where id = $1', [a.id]), /type_par_defaut_non_archive/);
  await assert.rejects(appeler(ALICE, 'delete from public.types_prise_alimentaire where id = $1', [a.id]), /par défaut/);
});

test('anonyme : exécution refusée', async () => {
  await assert.rejects(enTantQue(db, null, () => db.query('select public.designer_type_par_defaut($1, $2)', [REAL, ALICE])), /permission denied/);
});

test('jours de la semaine (RG-TMP-08) : tous les jours par défaut, jours choisis triés, jeu invalide refusé', async () => {
  const lire = async (id) => (await db.query('select jours_semaine from public.types_prise_alimentaire where id = $1', [id])).rows[0].jours_semaine;
  const defaut = await appeler(ALICE, `select public.creer_type_prise_alimentaire($1, 'Tous', '🍎', '10:00', '12:00') id`, [REAL]);
  assert.deepEqual(await lire(defaut.rows[0].id), [1, 2, 3, 4, 5, 6, 7]);
  const choisis = await appeler(ALICE,
    `select public.creer_type_prise_alimentaire($1, 'Week-end', '🥐', '08:00', '10:00', array[7, 6]::smallint[]) id`, [REAL]);
  assert.deepEqual(await lire(choisis.rows[0].id), [6, 7]);
  await assert.rejects(appeler(ALICE,
    `select public.creer_type_prise_alimentaire($1, 'Aucun', '🍎', '10:00', '12:00', array[]::smallint[])`, [REAL]), /au moins un jour/);
  await assert.rejects(appeler(ALICE,
    `select public.creer_type_prise_alimentaire($1, 'Hors', '🍎', '10:00', '12:00', array[8]::smallint[])`, [REAL]), /au moins un jour/);
  await assert.rejects(appeler(ALICE,
    `select public.creer_type_prise_alimentaire($1, 'Doublon', '🍎', '10:00', '12:00', array[1, 1]::smallint[])`, [REAL]), /au moins un jour/);
  await assert.rejects(appeler(ALICE, 'update public.types_prise_alimentaire set jours_semaine = array[0]::smallint[] where id = $1', [choisis.rows[0].id]),
    /check constraint/);
  await appeler(ALICE, 'update public.types_prise_alimentaire set jours_semaine = array[1, 3]::smallint[] where id = $1', [choisis.rows[0].id]);
  assert.deepEqual(await lire(choisis.rows[0].id), [1, 3]);
});
