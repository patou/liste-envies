export const environment = {
  // Clé publique Web Push (Firebase > Paramètres > Cloud Messaging > Certificats Web Push). Vide = push désactivé.
  vapidKey: "",
  production: true,
  // URL de l’émulateur Firebase Auth (tests e2e uniquement), absente en dev, recette et prod.
  authEmulatorUrl: undefined as string | undefined,
  firebaseConfig: {
    apiKey: "AIzaSyAF9dNJPzt0cu8azSICko5XnyiosM1YQL8",
    authDomain: "liste-envies.firebaseapp.com",
    databaseURL: "https://liste-envies.firebaseio.com",
    projectId: "liste-envies",
    storageBucket: "liste-envies.appspot.com",
    messagingSenderId: "783555297093"
  }
};
