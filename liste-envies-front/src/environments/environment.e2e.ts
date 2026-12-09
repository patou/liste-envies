// Environnement des tests e2e Playwright : Firebase Auth Emulator, aucun service Google réel.
export const environment = {
  // Clé publique Web Push : fournie par le serveur (variable GitHub VAPID_PUBLIC_KEY), pas ici. Vide = lue côté serveur.
  vapidKey: "",
  production: false,
  authEmulatorUrl: "http://127.0.0.1:9099" as string | undefined,
  firebaseConfig: {
    apiKey: "fake-api-key",
    authDomain: "demo-liste-envies.firebaseapp.com",
    projectId: "demo-liste-envies",
    appId: "1:000000000000:web:e2e"
  }
};
