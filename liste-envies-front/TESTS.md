# Tests du frontend : couverture, limites et contournements

Document de référence de la suite Vitest (`ng test`, builder unit-test d'Angular, jsdom). Au dernier relevé : 30 fichiers, 281 tests. Un nombre de tests ne prouve pas la couverture : la matrice ci-dessous indique, par fonction, ce qui est réellement vérifié, ce qui ne l'est pas et comment.

## Lancer

```bash
cd liste-envies-front
node node_modules/@angular/cli/bin/ng.js test --watch=false   # ou : npm test
```

Node 26, TypeScript 6, Angular 22.

## Stratégie

- Le code applicatif n'est pas modifié pour être testé. `vi.mock` et `vi.hoisted` ne fonctionnent pas avec le builder Angular : on injecte des doublures par les fournisseurs Angular et on simule le réseau.
- HTTP : `provideHttpClientTesting` (aucun appel réseau, aucune écriture sur la base partagée).
- Firebase : `src/app/testing/fake-firebase.ts` démarre un faux serveur Identity Toolkit local (connexion, inscription, mise à jour, lookup, e-mail de réinitialisation, jeton) utilisé par le vrai SDK via `connectAuthEmulator`. L'authentification réelle de l'appli est donc exercée, sans compte réel.
- Stores Akita réels dans la plupart des tests (`akitaConfig({ resettable: true })`, comme `app.module.ts`).
- Les rendus utilisent les mécanismes Angular réels : `TestBed.createComponent`, `componentRef.setInput`, ou un composant hôte avec signaux. Les entrées ne sont jamais remplacées par des fonctions.
- `src/app/testing/dom-polyfills.ts` : `matchMedia` et `ResizeObserver` absents de jsdom.
- `vitest.config.mjs` : Akita en ligne pour que Vitest le résolve.

## Matrice par fonction

| Fonction | Cas vérifiés | Fichiers | Exclus ou limites |
| --- | --- | --- | --- |
| Authentification | Connexion (succès, erreur), inscription, réinitialisation du mot de passe, session, déconnexion, changement d'utilisateur, `refreshUser`, intercepteur, guards, messages d'erreur Firebase, boîte de connexion rendue avec flux réels | `auth.service.spec`, `user-auth.spec`, `guards.spec`, `firebase-auth-error.service.spec`, `login-dialog.component.spec` | Connexion Google réelle (service externe) : seul l'échec capturé sans plantage est testé |
| État (Akita), services, résolveurs, pipes | Stores et requêtes, notifications, `WishesListService`, `WishService`, `MyWishService`, services API (chemins et verbes), couleurs, pipes | `state.spec`, `wishes-services.spec`, `api.services.spec`, `resolvers-color.spec`, `pipes.spec` | Appels vers un vrai serveur |
| Données de démonstration | Matrice utilisateur (propriétaire, inscrit, public) x confidentialité, anonymat forcé, add/update/remove | `demo.service.spec` | |
| Accueil, reçus, liste inexistante, connexion, menu latéral | Logique et états : chargement, colonnes selon la taille d'écran, redirections, compteurs, recherche, navigation, panneau latéral | `pages.spec` | Pas de rendu DOM complet de l'accueil ni du menu |
| Page d'une liste | Rendu réel : démo, propriétaire, visiteur, rechargement du store ; logique : couleurs, rechargement à la connexion, ajout via boîte, archivage succès/erreur | `list.render.spec`, `list.component.spec` | |
| Création de liste | Rendu de bout en bout : titre vers nom d'URL, navigation entre étapes, `POST /api/list/<nom>` avec le formulaire et le propriétaire, redirection, pré-remplissage depuis `?name=` | `add-update-list.render.spec`, `add-update-list.component.spec`, `add-update-list.users.spec` | Sélecteur d'image et de date non exercés en détail |
| Édition d'une liste | Pré-remplissage, nom en lecture seule, chargement du détail puis `POST` en conservant les partages, aucun `POST` si le chargement échoue | `add-update-list.edit.render.spec`, `add-update-list.users.spec` | |
| Envies : liste et cartes | Une carte par envie active, colonnes, actions « donner » connecté ou non, contenu, droits (participant, propriétaire, lecture seule), suggestions, commentaires | `list-of-wish.component.spec`, `wish-card.render.spec`, `wish-card.component.spec` | Animations, carrousel d'images |
| Édition d'une envie | Formulaire et validation | `wish-edit.component.spec` | |
| Filtres et tri | Toggles, recherche (à la sortie du champ), tri, puces et leur suppression, sur les vraies envies du store | `wish-filters-form.component.spec`, `wish-filters-form.render.spec` | |
| Partage | `user-share` avec un contrôle de formulaire | `user-share.component.spec` | |
| Cartes de liste et menu | Titre, propriétaires, lien, image, état actif, badge de notifications par liste, panier / archives / corbeille | `lists-items.spec` | Icône `RETIREMENT` non vérifiée (voir défauts) |
| Composants partagés | Avatar (initiales, Gravatar MD5), carte retournable, note, liens, images, éditeur HTML (Quill réel), « voir plus », pied de page | `shared-components.spec`, `editor-readmore.spec`, `lists-items.spec` | Envoi réel de fichier FilePond |
| Notifications | Rendu | `notifications.component.spec` | |
| Page About | Rendu, liens (`/connect`, `/`), absence de lien externe ou `javascript:`, images avec source | `about-page.component.spec` | Le slider tiers (script legacy externe) n'est pas testé |
| Non-régression Angular 22 | `ngModel` interne de Quill ne s'enregistre pas dans le formulaire parent (NG01354), valeur toujours liée | `editor-readmore.spec` | |
| Fournisseurs globaux et routes (sans NgModule) | Fournisseurs de `app.config.ts` (routeur, adaptateur de dates Moment, config Quill, options des notifications) ; aucune route `loadChildren`, chaque route chargée à la demande donne un composant | `app.config.spec` | Démarrage réel (`main.ts`, Firebase) non testé |
| Backend Java | Non touché (9 classes de test existantes) | | |

## Contournements de fixture (ne sont pas des comportements testés)

- Panneau factice pour `mat-tab-nav-bar` (rendus de la page liste et de la création/édition de liste) : `list.component.html` utilise `<nav mat-tab-nav-bar>` sans `[tabPanel]`, ce qui lève une erreur Material en mode développement uniquement. Le contrôle existe aussi avec Material 21.
- Tolérance ciblée de l'erreur `reading 'name'` dans les rendus de création et d'édition de liste (défaut préexistant, voir ci-dessous). Toute autre erreur est relancée.
- Doublures : `AuthService` dans les rendus de pages (l'authentification réelle est testée à part), `ColorManagementService` (dépend du global `tinycolor` chargé par script), `MatDialog`, `MatSnackBar`, `LoginPopUpService`.
- jsdom n'a pas de mise en page : hauteurs simulées pour « voir plus ». FilePond est simulé.
- `WishService` est espionné dans le rendu de `wish-card` pour vérifier les appels d'action.

## Défauts préexistants constatés (non corrigés, non affirmés comme voulus)

- `list.component.html` évalue `list.name` dans `<mat-menu>` hors du `@if (list)` : en mode aperçu (`/addList`), `list` n'est pas assignée et une erreur `reading 'name'` est levée à chaque détection de changements. Identique sur `develop`.
- Création de liste : `stepControl` n'est jamais affecté et `isLinear` vaut `false` : un nom d'URL invalide ne bloque ni « Suivant » ni « Créer » et aucun message d'erreur n'est affiché. Identique sur `develop`.
- `list-type-icon` : `RETIREMENT` affiche l'icône « home » alors que `getIconClassName` prévoit « globe ».

## Compatibilité avec la branche Signals / OnPush

Ces specs passent avec les entrées `input()` en signaux (branche `chore/signals-onpush` fusionnée localement) comme avec les `@Input()` classiques : les entrées sont posées via `setInput` ou un hôte à signaux, les composants hôtes de test utilisent des signaux (la détection de changements par défaut d'Angular 22 est OnPush).
