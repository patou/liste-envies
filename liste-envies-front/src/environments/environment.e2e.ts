// Environnement des tests e2e Playwright : Firebase Auth Emulator, aucun service Google réel.
export const environment = {
  // Clé publique Web Push (Firebase > Paramètres > Cloud Messaging > Certificats Web Push). Vide = push désactivé.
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
