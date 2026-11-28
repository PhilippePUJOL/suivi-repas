// Import réel d'un fichier produit par l'outil Préparateur (Open-Food-Facts), de bout en bout :
// lecture (format-aliments), planification, puis fonction SQL importer_aliments sur le mandant TEST.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { creerBase, enTantQue, idMandant } from './base-locale.js';
import { lireFichierAliments, planifierImport } from '../../shared/utils/format-aliments.js';
import { statutAliment } from '../../shared/utils/statut-aliment.js';

const ALICE = '11111111-1111-1111-1111-111111111111';
const FICHIER = new URL('../fixtures/import-preparateur-2026-11-28.json', import.meta.url);

test('fichier du Préparateur : 100 aliments lus, aucun rejet, statuts conformes à RG-REF-04', async () => {
  const texte = await readFile(FICHIER, 'utf8');
  const brut = JSON.parse(texte).aliments;
  const { lignes, erreurFichier } = lireFichierAliments(texte);
  assert.equal(erreurFichier, null);
  assert.equal(lignes.length, 100);
  assert.deepEqual(lignes.filter((l) => l.erreurs.length).map((l) => [l.numero, l.erreurs]), []);

  const plan = planifierImport(lignes, [], () => 'CREER');
  assert.equal(plan.compteRendu.crees, 100);
  assert.equal(plan.compteRendu.rejetes, 0);

  const db = await creerBase();
  const TEST = await idMandant(db, 'TEST');
  await db.query(`insert into public.utilisateurs_autorises (email, mandant_id) values ('alice@exemple.fr', $1)`, [TEST]);
  await db.query(`insert into auth.users (id, email) values ($1, 'alice@exemple.fr')`, [ALICE]);
  await enTantQue(db, ALICE, async () => {
    const creations = plan.operations.map((o) => o.valeurs);
    const r = await db.query('select public.importer_aliments($1, $2, $3) as r', [TEST, JSON.stringify(creations), '[]']);
    assert.equal(r.rows[0].r.crees, 100);
    const enBase = (await db.query('select * from public.aliments where mandant_id = $1', [TEST])).rows;
    const parNom = new Map(enBase.map((a) => [a.nom, a]));
    for (const [i, b] of brut.entries()) {
      const a = parNom.get(b.nom.trim());
      assert.ok(a, `ligne ${i + 1} absente`);
      // Valeurs : champ absent → NULL, sinon valeur identique.
      for (const g of ['energie_kcal', 'glucides_g', 'sucres_g', 'lipides_g', 'acides_gras_satures_g', 'proteines_g', 'fibres_g', 'sel_g', 'rendement_cuisson']) {
        assert.equal(a[g] === null ? null : Number(a[g]), b[g] ?? null, `ligne ${i + 1} ${b.nom} : ${g}`);
      }
      assert.equal(a.est_cuisinable, b.cuisinable);
      assert.equal(a.reference_externe, b.reference_externe === undefined ? null : String(b.reference_externe));
      assert.equal(a.source, b.source, `ligne ${i + 1} ${b.nom} : source`);
      // Statut calculé par la base = statut de l'aperçu = RG-REF-04.
      assert.equal(a.statut_evaluation, statutAliment(a), `ligne ${i + 1} ${b.nom} : statut`);
      assert.equal(a.statut_evaluation, plan.operations[i].statut);
    }
  });
});
