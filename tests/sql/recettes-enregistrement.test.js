import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creerBase, enTantQue, idMandant } from './base-locale.js';

const ALICE = '11111111-1111-1111-1111-111111111111';
const BOB = '22222222-2222-2222-2222-222222222222';

test('enregistrer_recette : création, remplacement, éléments supprimés, tout ou rien, sécurité', async () => {
  const db = await creerBase();
  const TEST = await idMandant(db, 'TEST');
  const REAL = await idMandant(db, 'REAL');
  await db.query(`insert into public.utilisateurs_autorises (email, mandant_id) values ('alice@exemple.fr', $1), ('bob@exemple.fr', $1)`, [TEST]);
  await db.query(`insert into auth.users (id, email) values ($1, 'alice@exemple.fr'), ($2, 'bob@exemple.fr')`, [ALICE, BOB]);

  let riz; let huile; let farine; let idRecette;
  await enTantQue(db, ALICE, async () => {
    riz = (await db.query(`insert into public.aliments (mandant_id, nom, est_cuisinable, rendement_cuisson, energie_kcal) values ($1, 'Riz', true, 2.5, 350) returning id`, [TEST])).rows[0].id;
    huile = (await db.query(`insert into public.aliments (mandant_id, nom, est_cuisinable, energie_kcal) values ($1, 'Huile', false, 900) returning id`, [TEST])).rows[0].id;
    farine = (await db.query(`insert into public.aliments (mandant_id, nom, est_cuisinable) values ($1, 'Farine', false) returning id`, [TEST])).rows[0].id;
    const enregistrer = (recette, compositions) => db.query('select public.enregistrer_recette($1, $2) as id', [JSON.stringify(recette), JSON.stringify(compositions)]);

    // Création : l'état est conservé pour un aliment cuisinable, effacé pour un état unique.
    const id = (await enregistrer(
      { mandant_id: TEST, nom: '  Riz gras ', poids_total_net_g: null },
      [{ aliment_id: riz, etat_aliment: 'CUIT', poids_g: 200 }, { aliment_id: huile, etat_aliment: 'CRU', poids_g: 10 }])).rows[0].id;
    let r = await db.query(`select nom, poids_total_net_g from public.recettes where id = $1`, [id]);
    assert.deepEqual(r.rows, [{ nom: 'Riz gras', poids_total_net_g: null }]);
    r = await db.query(`select aliment_id = $2 as est_riz, etat_aliment, poids_g::float, position from public.compositions_recette where recette_id = $1 order by position`, [id, riz]);
    assert.deepEqual(r.rows, [
      { est_riz: true, etat_aliment: 'CUIT', poids_g: 200, position: 0 },
      { est_riz: false, etat_aliment: null, poids_g: 10, position: 1 }]);

    // Modification : la composition est remplacée, doublons permis, poids total net renseigné.
    await enregistrer(
      { id, mandant_id: TEST, nom: 'Riz gras', poids_total_net_g: 500 },
      [{ aliment_id: riz, etat_aliment: 'CRU', poids_g: 100 }, { aliment_id: riz, etat_aliment: 'CRU', poids_g: 100 }]);
    r = await db.query(`select count(*)::int n from public.compositions_recette where recette_id = $1`, [id]);
    assert.equal(r.rows[0].n, 2);
    assert.equal((await db.query(`select poids_total_net_g::float p from public.recettes where id = $1`, [id])).rows[0].p, 500);

    // Aliment non évalué accepté (RG-CAL-05 : recette partiellement évaluée, pas bloquée).
    await enregistrer({ id, mandant_id: TEST, nom: 'Riz gras', poids_total_net_g: null }, [{ aliment_id: farine, poids_g: 50 }]);

    // Suppression physique d'un aliment : la ligne devient « Élément supprimé » (RG-SUP-02) et est conservée au réenregistrement.
    await db.query(`delete from public.aliments where id = $1`, [farine]);
    r = await db.query(`select aliment_id, est_element_supprime, libelle_element_supprime from public.compositions_recette where recette_id = $1`, [id]);
    assert.deepEqual(r.rows, [{ aliment_id: null, est_element_supprime: true, libelle_element_supprime: 'Élément supprimé' }]);
    await enregistrer(
      { id, mandant_id: TEST, nom: 'Riz gras', poids_total_net_g: null },
      [{ est_element_supprime: true, poids_g: 50 }, { aliment_id: huile, poids_g: 5 }]);
    r = await db.query(`select est_element_supprime, libelle_element_supprime, aliment_id is null as sans_aliment from public.compositions_recette where recette_id = $1 order by position`, [id]);
    assert.deepEqual(r.rows, [
      { est_element_supprime: true, libelle_element_supprime: 'Élément supprimé', sans_aliment: true },
      { est_element_supprime: false, libelle_element_supprime: null, sans_aliment: false }]);

    // Tout ou rien : une ligne invalide annule la modification complète.
    await assert.rejects(enregistrer({ id, mandant_id: TEST, nom: 'Autre nom', poids_total_net_g: 1 },
      [{ aliment_id: huile, poids_g: 5 }, { aliment_id: riz, poids_g: 5 }]), /cru ou cuit/);
    await assert.rejects(enregistrer({ id, mandant_id: TEST, nom: 'Autre nom', poids_total_net_g: 1 },
      [{ aliment_id: huile, poids_g: 5 }, { aliment_id: huile, poids_g: 0 }]), /poids_g|check/i);
    assert.equal((await db.query(`select nom from public.recettes where id = $1`, [id])).rows[0].nom, 'Riz gras');
    assert.equal((await db.query(`select count(*)::int n from public.compositions_recette where recette_id = $1`, [id])).rows[0].n, 2);

    // Création invalide : rien n'est créé.
    await assert.rejects(enregistrer({ mandant_id: TEST, nom: 'Vide' }, []), /au moins un aliment/);
    await assert.rejects(enregistrer({ mandant_id: TEST, nom: ' ' }, [{ aliment_id: huile, poids_g: 1 }]), /nom de la recette/);
    await assert.rejects(enregistrer({ mandant_id: TEST, nom: 'Fantôme' }, [{ aliment_id: '99999999-9999-9999-9999-999999999999', poids_g: 1 }]), /introuvable/);
    assert.equal((await db.query(`select count(*)::int n from public.recettes where nom in ('Vide', 'Fantôme')`)).rows[0].n, 0);

    // Mandant non habilité refusé.
    await assert.rejects(enregistrer({ mandant_id: REAL, nom: 'X' }, [{ aliment_id: huile, poids_g: 1 }]), /Accès refusé/);
    idRecette = id;
  });

  // Un autre utilisateur ne voit ni ne modifie la recette d'Alice (RLS).
  await enTantQue(db, BOB, async () => {
    assert.equal((await db.query(`select count(*)::int n from public.recettes`)).rows[0].n, 0);
    await assert.rejects(
      db.query('select public.enregistrer_recette($1, $2)', [JSON.stringify({ id: idRecette, mandant_id: TEST, nom: 'Piratée' }), JSON.stringify([{ aliment_id: huile, poids_g: 1 }])]),
      /introuvable|introuvable/);
  });
  // Sans connexion : refusé.
  await enTantQue(db, null, async () => {
    await assert.rejects(db.query('select public.enregistrer_recette($1, $2)', [JSON.stringify({ mandant_id: TEST, nom: 'X' }), '[]']), /permission denied|Accès refusé/);
  });
});

