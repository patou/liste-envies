import { describe, expect, it } from "vitest";
import { FirebaseAuthErrorService } from "./firebase-auth-error.service";

describe("FirebaseAuthErrorService", () => {
  const service = new FirebaseAuthErrorService();

  const cases: [string, string, string][] = [
    ["auth/email-already-in-use", "email", "Cette adresse email est déjà utilisée"],
    ["auth/invalid-email", "email", "Adresse email invalide"],
    ["auth/user-not-found", "email", "Aucun compte ne correspond à cet email"],
    ["auth/weak-password", "password", "Le mot de passe doit contenir au moins 6 caractères"],
    ["auth/wrong-password", "password", "Mot de passe incorrect"],
    ["auth/too-many-requests", "general", "Trop de tentatives. Réessayez plus tard"],
    ["auth/network-request-failed", "general", "Erreur de connexion. Vérifiez votre connexion internet"],
    ["auth/user-disabled", "general", "Ce compte a été désactivé"],
    ["auth/operation-not-allowed", "general", "Cette opération n'est pas autorisée"],
    ["auth/invalid-credential", "general", "Identifiants invalides"]
  ];

  it.each(cases)("traduit %s", (code, field, message) => {
    expect(service.getErrorMessage({ code })).toEqual({ field, message });
  });

  it("reprend le message d'une erreur inconnue", () => {
    expect(
      service.getErrorMessage({ code: "auth/autre", message: "boom" })
    ).toEqual({ field: "general", message: "boom" });
  });

  it("donne un message par défaut sans code ni message", () => {
    expect(service.getErrorMessage(undefined)).toEqual({
      field: "general",
      message: "Une erreur est survenue lors de l'authentification"
    });
  });
});
