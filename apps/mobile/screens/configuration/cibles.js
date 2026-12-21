// E-06 — Cibles nutritionnelles et poids de référence (docs/03 §5.6.3, F-CFG-04, RG-CIB-01 à 07, CA-16).
import { definirActionsCentrales } from '../../navigation.js';
import { el, remplacer } from '../../dom.js';
import { ligneGlissante } from '../../glisser.js';
import { ouvrirFeuille, barreActions, bandeauErreur, confirmer, notifier, supprimerAnnulable, chargement } from '../../ui.js';
import {
  listerCibles, enregistrerCible, retablirCiblesDeDepart,
  listerPoidsReference, ajouterPoidsReference, modifierPoidsReference, supprimerPoidsReference,
} from '../../../../shared/services/configuration.service.js';
import {
  GRANDEURS_CIBLE, LIBELLES_CIBLES, SOUS_GRANDEURS_CIBLE, basesPossibles, unite, validerCible, libelleDefinition,
  libelleEffective, poidsApplicable, validerPoids, dateEffetSuivante,
} from '../../../../shared/utils/cibles-config.js';
import { formaterNombre } from '../../../../shared/utils/calcul-nutritionnel.js';
import { dateLocale } from '../../../../shared/utils/fenetre-temporelle.js';
import { enteteSection, avecBouton } from './commun.js';

const LIBELLES_BASES = { ABSOLUE: 'Absolue', PAR_KG: 'Par kg', POURCENTAGE_ENERGIE: '% énergie' };

/** 'AAAA-MM-JJ' → 'JJ/MM/AAAA'. */
const dateFr = (d) => d.split('-').reverse().join('/');

/** « soit 120–150 g aujourd'hui » ou « Cible non calculable : poids de référence manquant ». */
function texteEffectif(cible, variables) {
  const l = libelleEffective(cible, variables);
  return /manquant/.test(l) ? `Cible non calculable : ${l}` : `soit ${l} aujourd'hui`;
}

// Libellé abrégé en liste, pour que la définition et la cible du jour tiennent sur deux lignes (le libellé complet reste dans l'aria-label et la fiche).
const LIBELLES_LIGNE = { ACIDES_GRAS_SATURES_G: 'dont saturés' };

export function afficherCibles(conteneur, contexte) {
  const mandantId = contexte.mandant.id;
  let actif = true;
  let cibles = [];
  let poids = [];
  const zoneErreur = el('div', { 'aria-live': 'assertive' });
  const zoneContenu = el('div', { class: 'pile' });
  const aujourdhui = () => dateLocale(new Date());
  const erreurAffichee = (erreur) => remplacer(zoneErreur, bandeauErreur(erreur.message, charger));

  const cibleDe = (g) => cibles.find((c) => c.grandeur === g) ?? null;
  const variables = () => ({
    poidsKg: poidsApplicable(poids, aujourdhui())?.poids_kg ?? null,
    energieKcal: cibleDe('ENERGIE_KCAL')?.valeur_cible ?? null,
  });

  async function charger() {
    remplacer(zoneErreur);
    try {
      const [c, p] = await Promise.all([listerCibles(mandantId), listerPoidsReference(mandantId)]);
      if (!actif) return;
      cibles = c;
      poids = p;
      dessiner();
    } catch (erreur) {
      if (actif) { remplacer(zoneContenu); erreurAffichee(erreur); }
    }
  }

  async function retablirCibles() {
    if (!(await confirmer({
      message: 'Vos cibles de lipides, glucides, protéines, fibres et sel seront remplacées par les valeurs de départ. La cible d\'énergie et votre poids ne changent pas.',
      libelleOui: 'Rétablir',
    }))) return;
    remplacer(zoneErreur);
    try {
      await retablirCiblesDeDepart(mandantId);
      notifier('Les cibles de départ sont rétablies.');
      await charger();
    } catch (erreur) { erreurAffichee(erreur); }
  }

  // ---------------------------------------------------------------- affichage
  function dessiner() {
    const v = variables();
    const courant = poidsApplicable(poids, aujourdhui());
    const manquants = [];
    if (!v.energieKcal) manquants.push('votre cible d\'énergie');
    if (!v.poidsKg) manquants.push('votre poids');

    const lignes = GRANDEURS_CIBLE.map((g) => {
      const c = cibleDe(g);
      const relative = c && c.base_cible !== 'ABSOLUE';
      const corps = el('button', {
          class: `config-ligne__corps config-cible carte${SOUS_GRANDEURS_CIBLE.has(g) ? ' config-cible--sous' : ''}`, type: 'button',
          'aria-label': `Cible ${LIBELLES_CIBLES[g]} : ${libelleDefinition(c)}. Modifier`,
          onclick: () => ouvrirFicheCible(g),
        },
        el('span', { class: 'config-ligne__titre' }, LIBELLES_LIGNE[g] ?? LIBELLES_CIBLES[g]),
        el('span', { class: `config-cible__def${c ? '' : ' texte-secondaire'}` }, libelleDefinition(c)),
        relative && el('span', { class: 'config-cible__jour texte-secondaire' }, texteEffectif(c, v)));
      return el('li', {}, corps);
    });

    remplacer(zoneContenu,
      manquants.length > 0 && el('p', { class: 'carte config-encart', role: 'note' },
        `Renseignez ${manquants.join(' et ')} pour calculer les cibles en % et par kg.`),
      el('button', { class: 'carte config-poids', type: 'button', onclick: ouvrirHistorique, 'aria-label': `Poids de référence : ${courant ? `${formaterNombre(courant.poids_kg)} kg depuis le ${dateFr(courant.date_effet)}` : 'aucun poids renseigné'}. Afficher l'historique` },
        el('h3', { id: 'titre-poids' }, 'Poids de référence'),
        courant ? el('strong', { class: 'config-poids__valeur' }, `${formaterNombre(courant.poids_kg)} kg`) : el('span', { class: 'config-poids__valeur' }, 'Aucun poids renseigné'),
        courant && el('span', { class: 'config-poids__date texte-secondaire' }, `depuis le ${dateFr(courant.date_effet)}`)),
      el('ul', { class: 'config-liste' }, lignes),
      el('p', { class: 'texte-secondaire' }, 'La définition des cibles s\'applique à toutes les dates, y compris passées. Un changement de poids s\'applique à partir de sa date d\'effet.'));
  }

  // ---------------------------------------------------------------- fiche d'une cible
  function ouvrirFicheCible(grandeur) {
    const existante = cibleDe(grandeur);
    const energie = grandeur === 'ENERGIE_KCAL';
    const { feuille, fermer, annuler } = ouvrirFeuille({ titre: `Cible : ${LIBELLES_CIBLES[grandeur]}` });
    const etat = {
      forme: existante?.forme_cible ?? 'VALEUR',
      base: existante?.base_cible ?? 'ABSOLUE',
    };
    const erreurFiche = el('div', { 'aria-live': 'assertive' });
    const u = unite(grandeur);
    const champ = (valeur, libelle) => el('input', {
      class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: formaterNombre(valeur), 'aria-label': libelle,
    });
    const valeur = champ(existante?.valeur_cible, 'Valeur cible');
    const basse = champ(existante?.valeur_basse, 'Valeur basse');
    const haute = champ(existante?.valeur_haute, 'Valeur haute');
    const zoneForme = el('div', { class: 'pile' });
    const zoneBase = el('div', { class: 'pile' });
    const zoneChamps = el('div', { class: 'pile' });
    const apercu = el('p', { class: 'texte-secondaire', 'aria-live': 'polite' });

    const lire = () => validerCible({
      grandeur, forme: etat.forme, base: etat.base, valeur: valeur.value, basse: basse.value, haute: haute.value,
    });

    function majApercu() {
      const r = lire();
      const relative = etat.base !== 'ABSOLUE';
      apercu.textContent = r.ligne && relative ? texteEffectif(r.ligne, variables()) : '';
    }
    [valeur, basse, haute].forEach((c) => c.addEventListener('input', majApercu));

    // Unité affichée dans le champ, à droite (le libellé reste court : une seule ligne, NFR-SUP-UI-04).
    function dessinerChamps() {
      const suffixe = etat.base === 'PAR_KG' ? `${u}/kg` : etat.base === 'POURCENTAGE_ENERGIE' ? '%' : u;
      const complet = etat.base === 'PAR_KG' ? `${u} par kg` : etat.base === 'POURCENTAGE_ENERGIE' ? '% de l\'énergie' : u;
      const avecUnite = (noeud, libelle, aide) => {
        noeud.setAttribute('aria-label', `${libelle}${aide ? ' (facultative)' : ''}, en ${complet}`);
        noeud.placeholder = aide ? 'facultative' : '';
        return el('label', { class: 'champ' }, el('span', {}, libelle),
          el('span', { class: 'config-cible__unite' }, noeud, el('span', { class: 'config-cible__suffixe', 'aria-hidden': 'true' }, suffixe)));
      };
      remplacer(zoneChamps, etat.forme === 'VALEUR'
        ? avecUnite(valeur, 'Valeur cible', false)
        : el('div', { class: 'config-cible__champs' }, avecUnite(basse, 'Valeur basse', true), avecUnite(haute, 'Valeur haute', true)));
      majApercu();
    }

    function segment(options, cle, libelleGroupe) {
      return el('div', { class: 'segmente', role: 'group', 'aria-label': libelleGroupe },
        options.map(([val, texte]) => el('button', {
          type: 'button', 'aria-pressed': String(etat[cle] === val),
          onclick: () => { etat[cle] = val; dessinerChoix(); },
        }, texte)));
    }

    function dessinerChoix() {
      if (energie) {
        remplacer(zoneForme, el('p', { class: 'texte-secondaire' },
          'Sert de référence aux cibles en % de l\'énergie. À partir de la V2, la dépense énergétique du jour prendra ce rôle.'));
        remplacer(zoneBase);
      } else {
        remplacer(zoneForme, el('div', { class: 'champ' }, el('span', {}, 'Forme'),
          segment([['VALEUR', 'Valeur cible'], ['PLAGE', 'Plage cible']], 'forme', 'Forme de la cible')));
        remplacer(zoneBase, el('div', { class: 'champ' }, el('span', {}, 'Base'),
          segment(basesPossibles(grandeur).map((b) => [b, LIBELLES_BASES[b]]), 'base', 'Base de la cible')));
      }
      dessinerChamps();
    }

    const enregistrer = el('button', { class: 'bouton bouton--principal bouton--large', type: 'button' }, 'Enregistrer');
    enregistrer.addEventListener('click', async () => {
      remplacer(erreurFiche);
      const r = lire();
      if (r.erreur) { remplacer(erreurFiche, bandeauErreur(r.erreur)); return; }
      try {
        await avecBouton(enregistrer, () => enregistrerCible(mandantId, r.ligne, existante?.id ?? null));
        fermer();
        notifier('Cible enregistrée.');
        await charger();
      } catch (erreur) { remplacer(erreurFiche, bandeauErreur(erreur.message)); }
    });

    // Disposition compacte (NFR-SUP-UI-04) : en-tête 48 px, choix Forme et Base sur une ligne chacun, champs de 40 px,
    // pied fixe ; la touche Suivant du clavier passe de la valeur basse à la valeur haute (clavier.js).
    feuille.classList.add('fiche-compacte');
    remplacer(feuille,
      el('div', { class: 'ligne ligne--espacee fiche-entete' },
        el('h2', {}, `Cible : ${LIBELLES_CIBLES[grandeur]}`),
        el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Fermer', onclick: annuler }, '✕')),
      erreurFiche, zoneForme, zoneBase, zoneChamps, apercu,
      el('div', { class: 'fiche-pied' },
        barreActions(el('button', { class: 'bouton bouton--large', type: 'button', onclick: annuler }, 'Annuler'), enregistrer)));
    dessinerChoix();
  }

  // ---------------------------------------------------------------- poids de référence
  /** Fiche de saisie d'un poids ; `ligne` = entrée de l'historique à modifier, ou null (nouvelle valeur). */
  function ouvrirFichePoids(ligne, surFin) {
    const { feuille, fermer, annuler } = ouvrirFeuille({ titre: ligne ? 'Modifier un poids' : 'Mettre à jour le poids' });
    const erreurFiche = el('div', { 'aria-live': 'assertive' });
    const saisiePoids = el('input', {
      class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off',
      value: formaterNombre(ligne?.poids_kg ?? poidsApplicable(poids, aujourdhui())?.poids_kg), 'aria-label': 'Poids en kilogrammes',
    });
    const date = el('input', { class: 'saisie', type: 'date', value: ligne?.date_effet ?? aujourdhui(), 'aria-label': 'Date d\'effet' });
    const mention = el('p', { class: 'texte-secondaire', 'aria-live': 'polite' });
    const autres = poids.filter((p) => p.id !== ligne?.id);

    // Création : si un poids existe déjà à la date saisie, l'enregistrement le remplace (une seule valeur par date d'effet).
    const existantA = (d) => (ligne ? null : poids.find((p) => p.date_effet === d) ?? null);

    function majMention() {
      const existant = existantA(date.value);
      if (existant) {
        mention.textContent = `Un poids de ${formaterNombre(existant.poids_kg)} kg existe déjà au ${dateFr(date.value)} : il sera remplacé.`;
      } else if (date.value && date.value < aujourdhui()) {
        const suivante = dateEffetSuivante(autres, date.value);
        mention.textContent = `Les cibles par kg seront recalculées à partir du ${dateFr(date.value)}`
          + (suivante ? `, jusqu'au ${dateFr(suivante)} (date d'effet suivante).` : '.');
      } else {
        mention.textContent = '';
      }
    }
    date.addEventListener('input', majMention);
    majMention();

    const enregistrer = el('button', { class: 'bouton bouton--principal bouton--large', type: 'button' }, 'Enregistrer');
    enregistrer.addEventListener('click', async () => {
      remplacer(erreurFiche);
      const r = validerPoids(saisiePoids.value, date.value);
      if (r.erreur) { remplacer(erreurFiche, bandeauErreur(r.erreur)); return; }
      try {
        const cible = ligne ?? existantA(date.value);
        await avecBouton(enregistrer, () => (cible
          ? modifierPoidsReference(mandantId, cible.id, date.value, r.poids)
          : ajouterPoidsReference(mandantId, date.value, r.poids)));
        fermer();
        notifier('Poids de référence enregistré.');
        await charger();
        surFin?.();
      } catch (erreur) { remplacer(erreurFiche, bandeauErreur(erreur.message)); }
    });

    remplacer(feuille,
      el('h2', {}, ligne ? 'Modifier un poids' : 'Mettre à jour le poids'),
      erreurFiche,
      el('label', { class: 'champ' }, el('span', {}, 'Poids (kg)'), saisiePoids),
      el('label', { class: 'champ' }, el('span', {}, 'Date d\'effet'), date),
      mention,
      barreActions(el('button', { class: 'bouton bouton--large', type: 'button', onclick: annuler }, 'Annuler'), enregistrer));
    saisiePoids.focus();
  }

  function ouvrirHistorique() {
    const { feuille, fermer } = ouvrirFeuille({ titre: 'Historique du poids de référence' });
    const erreurFiche = el('div', { 'aria-live': 'assertive' });
    const rouvrir = () => { fermer(); ouvrirHistorique(); };
    // Tap sur la ligne : modification ; glissement à gauche court = Modifier, long = Supprimer (RG-LST-03).
    const supprimerPoids = async (p, noeud) => {
      if (!(await confirmer({ message: `Supprimer le poids de ${formaterNombre(p.poids_kg)} kg (effet au ${dateFr(p.date_effet)}) ? Les cibles par kg seront recalculées sur la valeur précédente.`, libelleOui: 'Supprimer', danger: true }))) return;
      // Suppression différée de 4 s, annulable (RG-LST-03).
      supprimerAnnulable({
        message: 'Poids supprimé.',
        masquer: () => { noeud.style.display = 'none'; },
        restituer: () => { noeud.style.display = ''; },
        executer: async () => {
          try {
            await supprimerPoidsReference(mandantId, p.id);
            await charger();
            if (noeud.isConnected) rouvrir();
          } catch (erreur) { notifier(erreur.message); noeud.style.display = ''; }
        },
      });
    };
    const ouvrirPoids = (p) => { fermer(); ouvrirFichePoids(p, ouvrirHistorique); };
    const lignes = poids.map((p) => { const li = el('li', { class: 'config-item carte' }, ligneGlissante({
      declencher: true,
      actions: [
        { libelle: 'Modifier', ariaLabel: `Modifier le poids du ${dateFr(p.date_effet)}`, onclick: () => ouvrirPoids(p) },
        { libelle: 'Supprimer', ariaLabel: `Supprimer le poids du ${dateFr(p.date_effet)}`, danger: true, onclick: () => supprimerPoids(p, li) },
      ],
      contenu: el('div', { class: 'config-ligne' },
        el('button', {
          class: 'config-ligne__corps grandit', type: 'button', 'aria-label': `Modifier le poids du ${dateFr(p.date_effet)}`,
          onclick: () => ouvrirPoids(p),
        }, el('strong', {}, `${formaterNombre(p.poids_kg)} kg`), el('span', { class: 'texte-secondaire' }, `depuis le ${dateFr(p.date_effet)}`))),
    })); return li; });
    remplacer(feuille,
      el('h2', {}, 'Historique du poids'),
      erreurFiche,
      lignes.length === 0 ? el('p', {}, 'Aucun poids renseigné.') : el('ul', { class: 'config-liste' }, lignes),
      el('button', { class: 'bouton bouton--principal bouton--large', type: 'button', onclick: () => { fermer(); ouvrirFichePoids(null, ouvrirHistorique); } }, 'Ajouter un poids'),
      barreActions(el('button', { class: 'bouton bouton--large', type: 'button', onclick: fermer }, 'Fermer')));
  }

  remplacer(conteneur, enteteSection('Cibles nutritionnelles'), zoneErreur, zoneContenu);
  remplacer(zoneContenu, chargement());
  charger();
  const retirerActions = definirActionsCentrales({ retablir: retablirCibles, poids: () => ouvrirFichePoids(null), historique: ouvrirHistorique });
  return () => { actif = false; retirerActions(); };
}
