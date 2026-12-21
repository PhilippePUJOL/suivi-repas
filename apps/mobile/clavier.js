// Clavier virtuel (docs/03 §4.9) : le champ actif et la barre d'action restent accessibles,
// la touche Entrée enchaîne les champs, et le dernier champ propose de terminer.

const TYPES_SANS_CLAVIER = new Set(['checkbox', 'radio', 'hidden', 'button', 'submit', 'file', 'date', 'time', 'range', 'color']);

/** Champs de saisie au clavier du conteneur, dans l'ordre du DOM. */
function champsDe(conteneur) {
  return [...conteneur.querySelectorAll('input, textarea, select')].filter((c) =>
    !TYPES_SANS_CLAVIER.has(c.type) && !c.disabled && !c.readOnly && c.offsetParent !== null);
}

function conteneurDe(champ) {
  return champ.closest('.feuille') ?? champ.closest('.contenu') ?? document.body;
}

export function installerClavier() {
  const racine = document.documentElement;

  // 1. Hauteur du clavier : écart entre la fenêtre de mise en page et la zone réellement visible.
  //    (Avec interactive-widget=resizes-content, Chrome Android réduit déjà la mise en page : l'écart est nul.
  //    Sur iOS Safari, le clavier recouvre la page : l'écart fournit la hauteur à compenser.)
  const vv = window.visualViewport;
  function mesurer() {
    if (!vv) return;
    const ecart = Math.max(0, Math.round(racine.clientHeight - vv.height - vv.offsetTop));
    const ouvert = ecart > 80 || (racine.clientHeight - vv.height) > 120;
    racine.style.setProperty('--clavier', `${ecart}px`);
    racine.classList.toggle('clavier-ouvert', ouvert);
    if (ouvert) garderVisible(document.activeElement);
  }
  if (vv) {
    vv.addEventListener('resize', mesurer);
    vv.addEventListener('scroll', mesurer);
  }

  // 2. Le champ actif reste visible, au-dessus du clavier et de la barre d'action.
  let minuterie = null;
  function garderVisible(champ) {
    if (!champ || !champ.matches?.('input, textarea, select')) return;
    clearTimeout(minuterie);
    minuterie = setTimeout(() => champ.scrollIntoView?.({ block: 'center', behavior: 'smooth' }), 120);
  }

  // 3. Touche d'action du clavier : « Suivant » puis « OK » sur le dernier champ.
  document.addEventListener('focusin', (e) => {
    const champ = e.target;
    if (!champ.matches?.('input, textarea')) return;
    if (!TYPES_SANS_CLAVIER.has(champ.type) && champ.tagName === 'INPUT') {
      let indication = 'next';
      if (champ.type === 'search') indication = 'search';
      else {
        const champs = champsDe(conteneurDe(champ));
        if (champs.at(-1) === champ) indication = 'done';
      }
      champ.setAttribute('enterkeyhint', indication);
    }
    garderVisible(champ);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing || e.defaultPrevented) return; // défaut empêché : l'écran gère lui-même la touche
    const champ = e.target;
    if (champ.tagName !== 'INPUT' || TYPES_SANS_CLAVIER.has(champ.type)) return;
    e.preventDefault(); // jamais d'enregistrement implicite : la validation se fait par la barre d'action
    const champs = champsDe(conteneurDe(champ));
    const suivant = champs[champs.indexOf(champ) + 1];
    if (suivant && champ.type !== 'search') {
      suivant.focus();
      suivant.select?.();
    } else {
      champ.blur(); // dernier champ : on ferme le clavier, la barre d'action est visible
    }
  });
}
