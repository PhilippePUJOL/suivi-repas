import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creerBase, enTantQue, idMandant } from './base-locale.js';

const ALICE = '11111111-1111-1111-1111-111111111111';

test('importer_aliments : créations et mises à jour partielles, tout ou rien, sécurité', async () => {
  const db = await creerBase();
  const TEST = await idMandant(db, 'TEST');
  const REAL = await idMandant(db, 'REAL');
  await db.query(`insert into public.utilisateurs_autorises (email, mandant_id) values ('alice@exemple.fr', $1)`, [TEST]);
  await db.query(`insert into auth.users (id, email) values ($1, 'alice@exemple.fr')`, [ALICE]);

  await enTantQue(db, ALICE, async () => {
    const riz = (await db.query(`insert into public.aliments (mandant_id, nom, est_cuisinable, fibres_g) values ($1, 'Riz', true, 1.6) returning id`, [TEST])).rows[0].id;
    const importer = (creations, maj) => db.query('select public.importer_aliments($1, $2, $3) as r', [TEST, JSON.stringify(creations), JSON.stringify(maj)]);

    const r = await importer(
      [{ nom: ' Moutarde ', est_cuisinable: false, energie_kcal: 151 },
        { nom: 'Huile', est_cuisinable: false, energie_kcal: 900, glucides_g: 0, sucres_g: 0, lipides_g: 100, acides_gras_satures_g: 14, proteines_g: 0, fibres_g: 0, sel_g: 0 }],
      [{ id: riz, valeurs: { energie_kcal: 351, rendement_cuisson: 2.5 } }]);
    assert.deepEqual(r.rows[0].r, { crees: 2, mis_a_jour: 1 });
    const a = await db.query(`select nom, statut_evaluation, energie_kcal::float, fibres_g::float, rendement_cuisson::float from public.aliments order by nom`);
    assert.deepEqual(a.rows, [
      { nom: 'Huile', statut_evaluation: 'EVALUE', energie_kcal: 900, fibres_g: 0, rendement_cuisson: null },
      { nom: 'Moutarde', statut_evaluation: 'NON_EVALUE', energie_kcal: 151, fibres_g: null, rendement_cuisson: null },
      { nom: 'Riz', statut_evaluation: 'NON_EVALUE', energie_kcal: 351, fibres_g: 1.6, rendement_cuisson: 2.5 },
    ]);

    // Source et référence externe : créées, puis mises à jour seulement si présentes.
    await importer([{ nom: 'Bacon', est_cuisinable: false, source: 'OFF', reference_externe: '0012345' }], []);
    const bacon = (await db.query(`select id from public.aliments where nom = 'Bacon'`)).rows[0].id;
    await importer([], [{ id: bacon, valeurs: { source: 'OFF 2026' } }]);
    assert.deepEqual((await db.query(`select source, reference_externe from public.aliments where nom = 'Bacon'`)).rows[0], { source: 'OFF 2026', reference_externe: '0012345' });
    // Formats XS à XL créés avec la source, puis laissés intacts quand la clé est absente de la mise à jour.
    await importer([{ nom: 'Pomme', est_cuisinable: false, source: 'Ciqual 2025 — 13000', poids_format_s_g: 120, poids_format_m_g: 180 }], []);
    const pomme = (await db.query(`select id from public.aliments where nom = 'Pomme'`)).rows[0].id;
    await importer([], [{ id: pomme, valeurs: { poids_format_l_g: 220 } }]);
    assert.deepEqual((await db.query(`select source, poids_format_xs_g::float xs, poids_format_s_g::float s, poids_format_m_g::float m, poids_format_l_g::float l from public.aliments where nom = 'Pomme'`)).rows[0],
      { source: 'Ciqual 2025 — 13000', xs: null, s: 120, m: 180, l: 220 });
    await db.query(`delete from public.aliments where nom = 'Bacon'`);

    // Une ligne invalide annule tout l'import.
    await assert.rejects(importer([{ nom: 'Pain', est_cuisinable: false }, { nom: 'Faux', est_cuisinable: false, rendement_cuisson: 2 }], []), /aliment_rendement_si_cuisinable/);
    assert.equal((await db.query(`select count(*)::int n from public.aliments where nom = 'Pain'`)).rows[0].n, 0);

    // Mandant non habilité refusé.
    await assert.rejects(db.query('select public.importer_aliments($1, $2, $3)', [REAL, '[]', '[]']), /Accès refusé/);
  });
});
