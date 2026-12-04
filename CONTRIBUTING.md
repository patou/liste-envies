# Contribuer

1. Créer une branche depuis `develop`, une branche par sujet.
2. Développer la feature **avec ses tests** : unitaires (Vitest pour le front, JUnit pour le back) et, quand l'utilisateur voit la différence, un test e2e Playwright. Voir `TESTING.md` pour les lancer et pour les conventions.
3. Vérifier en local : `yarn test --watch=false` et `yarn lint` dans `liste-envies-front/`, `mvn clean test` dans `liste-envies-war/` si le back change.
4. Ouvrir une PR en brouillon. La CI lance les tests unitaires et le build (`ci.yml`) puis les tests e2e (`e2e.yml`). Le rapport e2e est publié sur `https://patou.github.io/liste-envies/pr-<numéro>/`.
5. Passer la PR en « prête » quand tout est vert et que la checklist de `.agents/skills/feature-ready/SKILL.md` est remplie.
6. Ne jamais committer de secret.
