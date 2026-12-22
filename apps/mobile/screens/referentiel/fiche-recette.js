// E-05 — Fiche recette (docs/03 §5.5.3, F-CAT-02, RG-REC-01, RG-ETAT-02, RG-CAL-05, RG-SUP-*) :
// composition d'aliments avec poids et état à la pesée, poids total net facultatif, valeurs
// calculées, en feuille plein écran.
import { el, remplacer, correspondRecherche } from '../../dom.js';
import { ouvrirFeuille, barreActions, bandeauErreur, notifier, notifierAvecAction, blocValeurs, confirmer, choisir } from '../../ui.js';
import { ligneGlissante } from '../../glisser.js';
import { listerAlimentsActifs } from '../../../../shared/services/aliment.service.js';
import {
  enregistrerRecette,
} from '../../../../shared/services/recette.service.js';
import { statutAliment } from '../../../../shared/utils/statut-aliment.js';
import { lireNombre, formaterNombre, formaterValeur } from '../../../../shared/utils/calcul-nutritionnel.js';
import { erreurRecette, resumeRecette, etatRequis, LIBELLE_ELEMENT_SUPPRIME } from '../../../../shared/utils/recette-referentiel.js';
import { valeursAvecChoix } from '../../ui-affichage-valeurs.js';
import { ouvrirFicheAliment } from './fiche-aliment.js';
import { copierElement } from './copier.js';

/**
 * Ouvre la fiche d'une recette : { mandantId, recette (absente = création), surChange, edition }.
 * La feuille s'ouvre en consultation (lecture seule) pour une recette existante ; le bouton
 * « Modifier » bascule en édition (docs/03 §5.5.3). `edition` ouvre directement en édition.
 * `recette` est une ligne de listerRecettes (avec compositions). surChange() est appelé après
 * toute modification (enregistrement, archivage, restauration, suppression).
 */
export function ouvrirFicheRecette({ mandantId, recette = null, modele = null, surChange, edition = false }) {
  const creation = !recette;
  const src = recette ?? modele; // `modele` : brouillon d'une copie (RG-CPY-03), la fiche reste une création
  let enEdition = creation || edition;
  const etat = { est_archive: Boolean(recette?.est_archive), aliments: null };
  let compteur = 0;
  // Une ligne : { cle, aliment, est_element_supprime, etat_aliment, poidsTexte }
  const lignes = (src?.compositions ?? []).map((c) => ({
    cle: ++compteur,
    aliment: c.est_element_supprime ? null : c.aliment,
    est_element_supprime: Boolean(c.est_element_supprime),
    etat_aliment: c.etat_aliment ?? null,
    poidsTexte: formaterNombre(c.poids_g),
  }));
  const empreinte = () => JSON.stringify([nom.value.trim(), poidsTotal.value.trim(), nombreParts.value.trim(),
    lignes.map((l) => [l.aliment?.id ?? null, l.est_element_supprime, l.etat_aliment, l.poidsTexte.trim()])]);
  // Abandon : confirmation seulement en édition et si la recette a changé.
  const { feuille, fermer, annuler } = ouvrirFeuille({
    titre: creation ? 'Créer une recette' : recette.nom, pleine: true,
    confirmerAbandon: () => enEdition && empreinte() !== reference.empreinte,
  });
  let titreRecette = recette?.nom ?? '';

  const zoneErreur = el('div', { 'aria-live': 'assertive' });
  const nom = el('input', { class: 'saisie', type: 'text', value: src?.nom ?? '', autocomplete: 'off', required: true });
  const poidsTotal = el('input', { class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': 'Poids total net de la recette en grammes', value: formaterNombre(src?.poids_total_net_g) });
  const nombreParts = el('input', { class: 'saisie', type: 'text', inputmode: 'numeric', autocomplete: 'off', 'aria-label': 'Nombre de parts de la recette', value: src?.nombre_parts ?? '' });
  let affichageDemande = null; // choix Entière / Par part / aux 100 g : non mémorisé entre deux ouvertures (RG-REC-06)
  const zoneLignes = el('div', { class: 'pile' });
  const zoneResume = el('div', { class: 'pile', 'aria-live': 'polite' });
  const instantane = () => ({ empreinte: empreinte(), nom: nom.value, poids: poidsTotal.value, parts: nombreParts.value, lignes: lignes.map((l) => ({ ...l })) });
  let reference = { empreinte: '', nom: '', poids: '', parts: '', lignes: [] };

  // ---------------------------------------------------------------- lecture
  function lignesLues() {
    return lignes.map((l) => ({ ...l, poids_g: lireNombre(l.poidsTexte) }));
  }

  function lireFormulaire() {
    const p = lireNombre(poidsTotal.value);
    return { nom: nom.value, poidsTotalNet: p, nombreParts: lireNombre(nombreParts.value), lignes: lignesLues() };
  }

  // ---------------------------------------------------------------- valeurs calculées
  function dessinerResume() {
    const lu = lireFormulaire();
    const calcul = lu.lignes.map((l) => ({ ...l, poids_g: l.poids_g > 0 ? l.poids_g : 0 }));
    const poidsNet = lu.poidsTotalNet > 0 ? lu.poidsTotalNet : null;
    const parts = Number.isInteger(lu.nombreParts) && lu.nombreParts > 0 ? lu.nombreParts : null;
    const r = resumeRecette({ poidsTotalNet: poidsNet, nombreParts: parts, lignes: calcul });
    remplacer(zoneResume,
      el('h2', {}, 'Valeurs calculées'),
      r.partiellementEvalue && el('div', { class: 'pile' },
        el('div', { class: 'ligne', style: 'flex-wrap: wrap' }, el('span', { class: 'badge badge--ambre' }, 'Partiellement évaluée')),
        el('ul', { class: 'texte-secondaire' }, r.enCause.map((c) => el('li', {}, c.motif ? `${c.nom} : ${c.motif}` : c.nom)))),
      lignes.length === 0
        ? el('p', { class: 'texte-secondaire' }, 'Ajoutez des aliments pour voir les valeurs de la recette.')
        : valeursAvecChoix({ resume: r, nombreParts: parts, poidsTotal: poidsNet, demande: affichageDemande, surChoix: (c) => { affichageDemande = c; dessinerResume(); } }));
  }
  poidsTotal.addEventListener('input', dessinerResume);
  nombreParts.addEventListener('input', dessinerResume);

  // ---------------------------------------------------------------- lignes
  const nomLigne = (l) => (l.est_element_supprime ? LIBELLE_ELEMENT_SUPPRIME : l.aliment.nom);
  const libelleEtat = (l) => (!l.est_element_supprime && etatRequis(l.aliment) && l.etat_aliment
    ? (l.etat_aliment === 'CUIT' ? 'Cuit' : 'Cru') : null);

  function dessinerLignes() {
    remplacer(zoneLignes,
      lignes.length === 0 && el('p', { class: 'texte-secondaire' }, 'Aucun aliment pour l\'instant.'),
      lignes.length > 0 && el('div', { class: 'carte', style: 'padding: 0; overflow: hidden' }, lignes.map(enEdition ? ligneEdition : ligneConsultation)));
  }

  function retirer(ligne, annulable = false) {
    const index = lignes.indexOf(ligne);
    lignes.splice(index, 1);
    dessinerLignes();
    dessinerResume();
    // Retrait par glissement : annulable 4 s, la ligne reprend sa place (RG-LST-03).
    if (annulable) notifierAvecAction('Aliment retiré de la recette', 'Annuler', () => {
      lignes.splice(Math.min(index, lignes.length), 0, ligne);
      dessinerLignes();
      dessinerResume();
    });
  }

  // Même structure que la ligne du Référentiel (lignes-referentiel.js, ligneRecettePlat) :
  // icône + nom à gauche, poids puis énergie à droite, badges (état, Non évalué) en seconde ligne.
  function contenuLigne(l, { detail = null, onclick, ariaLabel }) {
    const poids = lireNombre(l.poidsTexte);
    const aPoids = poids > 0;
    const supprime = l.est_element_supprime;
    const bouton = el('button', {
      class: 'resultat-recherche', type: 'button', style: 'flex-direction: column; align-items: stretch; gap: 2px',
      'aria-label': ariaLabel, ...(detail ? { 'aria-expanded': 'false' } : {}), onclick: () => onclick(bouton),
    },
    el('div', { class: 'ligne' },
      supprime
        ? el('em', { class: 'grandit' }, LIBELLE_ELEMENT_SUPPRIME)
        : el('span', { class: 'grandit' }, l.aliment.icone ? `${l.aliment.icone} ` : '', l.aliment.nom),
      el('span', { class: 'texte-secondaire' }, aPoids ? `${formaterNombre(poids)} g` : 'poids à saisir'),
      aPoids && !supprime && el('span', { class: 'texte-secondaire' },
        `${formaterValeur('energie_kcal', resumeLigne(l).valeurs.energie_kcal)} kcal`)),
    el('div', { class: 'ligne', style: 'flex-wrap: wrap' },
      libelleEtat(l) && el('span', { class: 'badge' }, libelleEtat(l)),
      !supprime && statutAliment(l.aliment) === 'NON_EVALUE' && el('span', { class: 'badge badge--ambre' }, 'Non évalué')));
    return bouton;
  }
  const resumeLigne = (l) => resumeRecette({ poidsTotalNet: null, lignes: [{ ...l, poids_g: lireNombre(l.poidsTexte) > 0 ? lireNombre(l.poidsTexte) : 0 }] });

  // Consultation : un tap déplie les valeurs de la ligne sous elle (comme le Référentiel). Pas de glissement.
  function ligneConsultation(l) {
    const panneau = el('div', { class: 'detail-referentiel pile', hidden: true }, blocValeurs(resumeLigne(l).valeurs));
    const bouton = contenuLigne(l, {
      detail: panneau, ariaLabel: `Détail de ${nomLigne(l)}`,
      onclick: (b) => { panneau.hidden = !panneau.hidden; b.setAttribute('aria-expanded', String(!panneau.hidden)); },
    });
    return el('div', {}, bouton, panneau);
  }

  // Édition : le tap ouvre la feuille poids / état, le glissement à gauche retire.
  function ligneEdition(l) {
    return ligneGlissante({
      declencher: true, // gauche = Retirer, déclenché en fin de geste (RG-LST-03) ; la recette n'est enregistrée qu'à Enregistrer
      contenu: contenuLigne(l, { ariaLabel: `Modifier le poids et l'état de ${nomLigne(l)}`, onclick: () => ouvrirEditionLigne(l) }),
      actions: [{ libelle: 'Retirer', ariaLabel: `Retirer ${nomLigne(l)} de la recette`, danger: true, onclick: () => retirer(l, true) }],
    });
  }

  // Petite feuille poids + état à la pesée (briques de l'ancienne ligne éditable).
  function ouvrirEditionLigne(l, nouvelle = false) {
    const { feuille: f, fermer: fermerLigne, annuler: annulerLigne } = ouvrirFeuille({ titre: nomLigne(l), confirmerAbandon: false,
      surFermeture: () => { if (nouvelle && !l.poidsTexte.trim() && lignes.includes(l)) retirer(l); } });
    let etatLocal = l.etat_aliment;
    const poids = el('input', { class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: l.poidsTexte, 'aria-label': `Poids en grammes de ${nomLigne(l)}` });
    const avecEtat = !l.est_element_supprime && etatRequis(l.aliment);
    const segmente = avecEtat && el('div', { class: 'segmente', role: 'group', 'aria-label': `État à la pesée de ${l.aliment.nom}` },
      ['CRU', 'CUIT'].map((valeur) => el('button', {
        type: 'button', 'aria-pressed': String(etatLocal === valeur),
        onclick: () => { etatLocal = valeur; segmente.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(['CRU', 'CUIT'][i] === etatLocal))); },
      }, valeur === 'CRU' ? 'Cru' : 'Cuit')));
    const titreLigne = el('h2', {}, nomLigne(l));
    // Saut vers la fiche de l'aliment (RG-LST-08) : la fiche s'ouvre par-dessus cette feuille, qui garde ses saisies.
    const sauter = !l.est_element_supprime && el('button', {
      class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Ouvrir la fiche de l\'aliment',
      onclick: () => ouvrirFicheAliment({
        mandantId, aliment: l.aliment,
        surChange: (a) => {
          if (!a) return;
          l.aliment = a;
          if (etat.aliments) etat.aliments = [...etat.aliments.filter((x) => x.id !== a.id), a].sort((x, y) => x.nom.localeCompare(y.nom, 'fr'));
          titreLigne.textContent = nomLigne(l);
          dessinerLignes();
          dessinerResume();
        },
      }),
    }, '↗');
    const valider = () => {
      l.poidsTexte = poids.value;
      l.etat_aliment = etatLocal;
      fermerLigne();
      dessinerLignes();
      dessinerResume();
    };
    poids.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); valider(); } });
    remplacer(f,
      el('div', { class: 'ligne ligne--espacee' }, titreLigne,
        el('div', { class: 'ligne' }, sauter, el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Fermer', onclick: annulerLigne }, '✕'))),
      el('div', { class: 'ligne-recette pile' },
        el('label', { class: 'champ' }, el('span', {}, 'Poids (g)'), poids),
        segmente),
      barreActions(el('button', { class: 'bouton bouton--large', type: 'button', onclick: annulerLigne }, 'Annuler'),
        el('button', { class: 'bouton bouton--large bouton--principal', type: 'button', onclick: valider }, 'OK')));
    poids.focus();
  }

  // ---------------------------------------------------------------- ajout d'un aliment (recherche restreinte aux aliments)
  async function ouvrirRecherche() {
    remplacer(zoneErreur);
    if (!etat.aliments) {
      try {
        etat.aliments = await listerAlimentsActifs(mandantId);
      } catch (erreur) {
        remplacer(zoneErreur, bandeauErreur(erreur.message, ouvrirRecherche));
        return;
      }
    }
    const { feuille: recherche, fermer: fermerRecherche, annuler: annulerRecherche } = ouvrirFeuille({ titre: 'Ajouter un aliment', pleine: true, confirmerAbandon: false });
    const champ = el('input', { class: 'saisie', type: 'search', placeholder: 'Rechercher un aliment', autocomplete: 'off', 'aria-label': 'Rechercher un aliment' });
    const resultats = el('div', { class: 'carte', style: 'padding: 0; overflow: hidden', role: 'listbox', 'aria-label': 'Aliments' });

    const ajouter = (aliment) => {
      etat.aliments = [...etat.aliments.filter((a) => a.id !== aliment.id), aliment].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
      const ligne = { cle: ++compteur, aliment, est_element_supprime: false, etat_aliment: null, poidsTexte: '' };
      lignes.push(ligne);
      dessinerLignes();
      dessinerResume();
      fermerRecherche();
      ouvrirEditionLigne(ligne, true);
    };
    // Copie d'un aliment (RG-CPY-04) : la copie enregistrée est ajoutée comme une ligne neuve (RG-CPY-05).
    const copierAliment = (a) => copierElement({
      mandantId, type: 'ALIMENT', element: a, noms: () => etat.aliments.map((x) => x.nom),
      surChange: (cree) => { if (cree) ajouter(cree); },
    });
    const creerALaVolee = () => {
      const texte = champ.value.trim();
      fermerRecherche();
      ouvrirFicheAliment({ mandantId, aliment: null, nomInitial: texte, surChange: (a) => { if (a) ajouter(a); } });
    };

    function dessiner() {
      const visibles = etat.aliments.filter((a) => correspondRecherche(a.nom, champ.value)).slice(0, 50);
      remplacer(resultats,
        visibles.map((a) => ligneGlissante({
          declencher: true, // gauche = Copier, déclenché en fin de geste (RG-CPY-04)
          actions: [{ libelle: 'Copier', ariaLabel: `Copier ${a.nom}`, onclick: () => copierAliment(a) }],
          contenu: el('button', {
            class: 'resultat-recherche', type: 'button', role: 'option', 'aria-label': `Ajouter ${a.nom}`, onclick: () => ajouter(a),
          },
          el('span', { class: 'grandit' }, a.icone ? `${a.icone} ` : '', a.nom),
          statutAliment(a) === 'NON_EVALUE' && el('span', { class: 'badge badge--ambre' }, 'Non évalué'),
          a.est_cuisinable && el('span', { class: 'badge' }, 'Se cuisine')),
        })),
        champ.value.trim() && el('button', { class: 'resultat-recherche resultat-recherche--creer', type: 'button', onclick: creerALaVolee },
          `+ Créer l'aliment « ${champ.value.trim()} »`),
        visibles.length === 0 && !champ.value.trim() && el('p', { class: 'texte-secondaire', style: 'padding: var(--espace-3)' }, 'Aucun aliment actif. Saisissez un nom pour en créer un.'));
    }
    champ.addEventListener('input', dessiner);
    remplacer(recherche,
      el('div', { class: 'ligne ligne--espacee' },
        el('h2', {}, 'Ajouter un aliment'),
        el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Fermer', onclick: annulerRecherche }, '✕')),
      champ, resultats);
    dessiner();
    champ.focus();
  }

  // ---------------------------------------------------------------- enregistrement
  const boutonEnregistrer = el('button', { class: 'bouton bouton--principal bouton--large', type: 'button' }, creation ? 'Créer la recette' : 'Enregistrer');
  boutonEnregistrer.addEventListener('click', async () => {
    remplacer(zoneErreur);
    const lu = lireFormulaire();
    const message = erreurRecette(lu);
    if (message) return remplacer(zoneErreur, bandeauErreur(message));
    boutonEnregistrer.disabled = true;
    boutonEnregistrer.setAttribute('aria-busy', 'true');
    try {
      const idEnregistre = await enregistrerRecette(mandantId, { id: recette?.id ?? null, nom: lu.nom, poidsTotalNet: lu.poidsTotalNet, nombreParts: lu.nombreParts, lignes: lu.lignes });
      notifier(creation ? `« ${lu.nom.trim()} » créée.` : `« ${lu.nom.trim()} » enregistrée.`);
      surChange?.(idEnregistre);
      if (creation) { fermer(); return; }
      // Recette existante : on reste sur la feuille, en consultation (la croix ramène à l'écran d'origine).
      titreRecette = lu.nom.trim();
      reference = instantane();
      enEdition = false;
      boutonEnregistrer.disabled = false;
      boutonEnregistrer.removeAttribute('aria-busy');
      dessiner();
    } catch (erreur) {
      remplacer(zoneErreur, bandeauErreur(erreur.message));
      boutonEnregistrer.disabled = false;
      boutonEnregistrer.removeAttribute('aria-busy');
    }
  });

  // Annuler en édition : création = fermeture ; recette existante = retour à la consultation.
  async function annulerEdition() {
    if (creation) return annuler();
    if (empreinte() !== reference.empreinte && !(await confirmer({ message: 'Abandonner les modifications en cours ?', libelleOui: 'Abandonner', libelleNon: 'Continuer', danger: true }))) return;
    nom.value = reference.nom;
    poidsTotal.value = reference.poids;
    nombreParts.value = reference.parts;
    lignes.splice(0, lignes.length, ...reference.lignes.map((l) => ({ ...l })));
    remplacer(zoneErreur);
    enEdition = false;
    dessiner();
  }

  async function menuFiche() {
    const choix = await choisir({ titre: titreRecette, message: 'Que faire de cette recette ?', options: [{ libelle: 'Copier', valeur: 'copier' }] });
    if (choix === 'copier') await copierElement({ mandantId, type: 'RECETTE', element: recette, surChange: () => surChange?.() });
  }

  // ---------------------------------------------------------------- assemblage
  function dessiner() {
    dessinerLignes();
    dessinerResume();
    const poidsNet = lireNombre(poidsTotal.value);
    const nbParts = lireNombre(nombreParts.value);
    remplacer(feuille,
      el('div', { class: 'ligne ligne--espacee' },
        el('h2', {}, creation ? 'Créer une recette' : (enEdition ? 'Modifier la recette' : titreRecette)),
        el('div', { class: 'ligne' },
          !creation && el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Plus d\'actions', onclick: menuFiche }, '⋮'),
          el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Fermer', onclick: annuler }, '✕'))),
      zoneErreur,
      etat.est_archive && el('div', { class: 'ligne' }, el('span', { class: 'badge' }, 'Archivée')),
      enEdition && el('label', { class: 'champ' }, el('span', {}, 'Nom'), nom),
      el('h2', {}, 'Aliments'),
      zoneLignes,
      enEdition && el('button', { class: 'bouton bouton--large', type: 'button', onclick: ouvrirRecherche }, '+ Ajouter un aliment'),
      enEdition
        ? [el('div', { class: 'champs-cote-a-cote' },
          el('label', { class: 'champ' }, el('span', {}, 'Poids total net (g)'), poidsTotal),
          el('label', { class: 'champ' }, el('span', {}, 'Nombre de parts'), nombreParts)),
        el('small', { class: 'texte-secondaire' }, 'Poids total : portion en grammes. Nombre de parts : portion en parts et valeurs par part. Tous deux facultatifs.')]
        : (poidsNet > 0 || Number.isInteger(nbParts) && nbParts > 0) && el('p', { class: 'texte-secondaire' },
          [poidsNet > 0 && `Poids total net : ${formaterNombre(poidsNet)} g`, nbParts > 0 && `Nombre de parts : ${nbParts}`].filter(Boolean).join(' · ')),
      zoneResume,
      enEdition
        ? barreActions(el('button', { class: 'bouton bouton--large', type: 'button', onclick: annulerEdition }, 'Annuler'), boutonEnregistrer)
        : barreActions(el('button', { class: 'bouton bouton--large bouton--principal', type: 'button', onclick: () => { enEdition = true; dessiner(); } }, 'Modifier')));
  }

  reference = instantane();
  dessiner();
  if (creation) nom.focus();
}
