// Évolution 13 — calories actives de la journée (PGlite).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { creerBase, enTantQue, idMandant } from './base-locale.js';

const ALICE = '11111111-1111-1111-1111-111111111111';
const BOB = '22222222-2222-2222-2222-222222222222';
let db, REAL;
const appeler = (uid, sql, params) => enTantQue(db, uid, () => db.query(sql, params));
const lire = async (uid, jour) => (await appeler(uid,
  'select kcal from public.calories_actives_jour where mandant_id = $1 and jour = $2', [REAL, jour])).rows;

before(async () => {
  db = await creerBase();
  REAL = await idMandant(db, 'REAL');
  await db.query(`insert into public.utilisateurs_autorises (email, mandant_id) values ('alice@exemple.fr', $1), ('bob@exemple.fr', $1)`, [REAL]);
  await db.query(`insert into auth.users (id, email) values ($1, 'alice@exemple.fr'), ($2, 'bob@exemple.fr')`, [ALICE, BOB]);
});

test('absence de ligne par défaut ; création puis mise à jour sans doublon', async () => {
  assert.deepEqual(await lire(ALICE, '2026-11-29'), []);
  await appeler(ALICE, `select public.definir_calories_actives($1, '2026-11-29', 320)`, [REAL]);
  await appeler(ALICE, `select public.definir_calories_actives($1, '2026-11-29', 450.5)`, [REAL]);
  const l = await lire(ALICE, '2026-11-29');
  assert.equal(l.length, 1);
  assert.equal(Number(l[0].kcal), 450.5);
});

test('0 supprime la ligne ; valeurs négatives ou excessives refusées', async () => {
  await appeler(ALICE, `select public.definir_calories_actives($1, '2026-11-29', 0)`, [REAL]);
  assert.deepEqual(await lire(ALICE, '2026-11-29'), []);
  await assert.rejects(appeler(ALICE, `select public.definir_calories_actives($1, '2026-11-29', -5)`, [REAL]), /comprises entre 0 et 20 000/);
  await assert.rejects(appeler(ALICE, `select public.definir_calories_actives($1, '2026-11-29', 25000)`, [REAL]), /comprises entre 0 et 20 000/);
});

test('isolation : Bob ne voit pas les calories d\'Alice et ses jours sont indépendants', async () => {
  await appeler(ALICE, `select public.definir_calories_actives($1, '2026-11-28', 200)`, [REAL]);
  assert.deepEqual(await lire(BOB, '2026-11-28'), []);
  await appeler(BOB, `select public.definir_calories_actives($1, '2026-11-28', 90)`, [REAL]);
  assert.equal(Number((await lire(ALICE, '2026-11-28'))[0].kcal), 200);
  assert.equal(Number((await lire(BOB, '2026-11-28'))[0].kcal), 90);
});
