export const environment = {
  // Clé publique Web Push : fournie par le serveur (variable GitHub VAPID_PUBLIC_KEY), pas ici. Vide = lue côté serveur.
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
