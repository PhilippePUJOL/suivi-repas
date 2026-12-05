// E-06 — Configuration (docs/03 §5.6). Sections : types de prise alimentaire (#/configuration/types),
// bases courantes (/bases), cibles nutritionnelles (/cibles), import des aliments (/import, F-CFG-05),
// compte et mandant (écran de base). Import / export via le bouton d'action flottant (app.js, F-NAV-01).
import { el, remplacer } from '../../dom.js';
import { confirmer, bandeauErreur } from '../../ui.js';
import { quitterSession, recharger } from '../../navigation.js';
import { changerMandant, CODES_MANDANT } from '../../../../shared/services/mandant.service.js';
import { barreSections } from './commun.js';
import { afficherTypes } from './types.js';
import { afficherBases } from './bases.js';
import { afficherCibles } from './cibles.js';
import { afficherImport } from './import-export.js';

const LIBELLES = { REAL: 'Usage réel', TEST: 'Essais et tests' };

export function afficher(conteneur, contexte, params = []) {
  switch (params[0]) {
    case 'types': return afficherTypes(conteneur, contexte);
    case 'bases': return afficherBases(conteneur, contexte);
    case 'cibles': return afficherCibles(conteneur, contexte);
    case 'import': return afficherImport(conteneur, contexte);
    default: return afficherCompte(conteneur, contexte);
  }
}

function afficherCompte(conteneur, contexte) {
  const utilisateur = contexte.session?.user;
  const nom = utilisateur?.user_metadata?.full_name ?? utilisateur?.user_metadata?.name ?? '';
  const zoneErreur = el('div', { 'aria-live': 'polite' });

  // Changement de mandant sans nouvelle authentification (RG-MND-04) : vérification de
  // l'habilitation, puis rechargement complet pour ne rien garder du mandant précédent.
  const boutonsMandant = CODES_MANDANT.filter((code) => code !== contexte.mandant.code).map((code) => el('button', {
    class: 'bouton bouton--large', type: 'button',
    onclick: async (e) => {
      const bouton = e.currentTarget;
      if (!(await confirmer({ message: `Passer au mandant ${code} (${LIBELLES[code]}) ? L'écran sera réinitialisé.`, libelleOui: `Passer à ${code}` }))) return;
      bouton.disabled = true;
      remplacer(zoneErreur);
      try {
        await changerMandant(code);
        recharger('accueil');
      } catch (erreur) {
        remplacer(zoneErreur, bandeauErreur(erreur.message));
        bouton.disabled = false;
      }
    },
  }, `Passer au mandant ${code}`));

  const carteSection = (cle, icone, titre, texte) => el('a', { class: 'carte ligne config-lien', href: `#/configuration/${cle}` },
    el('span', { class: 'config-lien__icone', 'aria-hidden': 'true' }, icone),
    el('span', { class: 'grandit' }, el('strong', {}, titre), el('br'), el('span', { class: 'texte-secondaire' }, texte)),
    el('span', { 'aria-hidden': 'true' }, '›'));

  remplacer(conteneur,
    barreSections('compte'),
    el('div', { class: 'pile' },
      carteSection('types', '🍽️', 'Types de prise alimentaire', 'Fenêtres horaires, priorités, type par défaut'),
      carteSection('bases', '🫒', 'Bases courantes', 'Aliments en accès rapide et grammage par défaut'),
      carteSection('cibles', '🎯', 'Cibles nutritionnelles', 'Cibles, poids de référence, cibles de départ')),
    el('section', { class: 'carte pile', 'aria-labelledby': 'titre-compte' },
      el('h2', { id: 'titre-compte' }, 'Compte et mandant'),
      el('p', {}, nom || 'Compte Google'),
      el('p', { class: 'texte-secondaire' }, utilisateur?.email ?? ''),
      el('p', {}, 'Mandant actif : ', el('strong', {}, `${contexte.mandant.code} — ${contexte.mandant.libelle}`)),
      zoneErreur,
      boutonsMandant,
      el('button', {
        class: 'bouton bouton--large', type: 'button',
        onclick: async () => {
          if (await confirmer({ message: 'Se déconnecter ? Il faudra choisir le mandant et repasser par Google à la prochaine ouverture.', libelleOui: 'Se déconnecter' })) {
            await quitterSession();
          }
        },
      }, 'Se déconnecter')));
}
