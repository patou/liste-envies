let polyfillCharge = false;

/** Vrai si le navigateur gère nativement `display: grid-lanes` (Safari 26.4+ à ce jour). */
export function supportsNativeGridLanes(): boolean {
  return typeof CSS !== "undefined" && !!CSS.supports && CSS.supports("display", "grid-lanes");
}

/**
 * Charge (une seule fois, en différé) le polyfill de `display: grid-lanes` quand le navigateur
 * ne le gère pas. Le polyfill repère les conteneurs portant `--grid-lanes-polyfill: 1` et les
 * remet en page à chaque changement de taille ou d'enfants. En cas d'échec, le repli CSS
 * (colonnes) reste en place.
 */
export function chargerPolyfillGridLanes(): Promise<void> {
  if (polyfillCharge || supportsNativeGridLanes()) {
    return Promise.resolve();
  }
  polyfillCharge = true;
  return import("grid-lanes-polyfill")
    .then(m => {
      m.init({ force: true });
    })
    .catch(() => {
      polyfillCharge = false;
    });
}
