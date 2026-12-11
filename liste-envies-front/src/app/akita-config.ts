import { akitaConfig, enableAkitaProdMode } from "@akita-to-ngrx-signals/core";
import { environment } from "../environments/environment";

/**
 * Configuration globale d'Akita, a appeler avant la creation des stores.
 * `resettable` est indispensable : sans lui `store.reset()` ne fait rien et les
 * envies de la liste precedente restent affichees quand on change de liste.
 */
export function configureAkita() {
  akitaConfig({ resettable: true });

  if (environment.production) {
    enableAkitaProdMode();
  }
}
