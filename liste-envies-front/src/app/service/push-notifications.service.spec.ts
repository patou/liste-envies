import { TestBed } from "@angular/core/testing";
import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { beforeEach, describe, expect, it } from "vitest";
import { NavigateurPush, PushNotificationsService } from "./push-notifications.service";

describe("PushNotificationsService", () => {
  let service: PushNotificationsService;
  let http: HttpTestingController;
  let stock: string | null;
  let vue: boolean;
  let permission: NotificationPermission;
  let navigateur: NavigateurPush;
  const base = "/api/utilisateur/camille@exemple.fr/notifications/push-token";

  beforeEach(() => {
    stock = null;
    vue = false;
    permission = "default";
    navigateur = {
      vapidKey: "cle-publique",
      pris: async () => true,
      permission: () => permission,
      demander: async () => permission,
      obtenirJeton: async () => "jeton-1",
      supprimerJeton: async () => {},
      lire: () => stock,
      invitationVue: () => vue,
      marquerInvitationVue: () => (vue = true),
      ecrire: j => (stock = j)
    };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(PushNotificationsService);
    service.navigateur = navigateur;
    http = TestBed.inject(HttpTestingController);
  });

  it("est indisponible sans clé publique ou sans navigateur compatible", async () => {
    navigateur.vapidKey = "";
    await service.initialiser();
    expect(service.etat()).toBe("indisponible");
    navigateur.vapidKey = "k";
    navigateur.pris = async () => false;
    await service.initialiser();
    expect(service.etat()).toBe("indisponible");
  });

  it("la clé publique vient du serveur (variable VAPID_PUBLIC_KEY) quand elle n'est pas dans le code", async () => {
    navigateur.vapidKey = "";
    const p = service.initialiser("camille@exemple.fr");
    http.expectOne("/api/utilisateur/camille@exemple.fr/notifications/push-config").flush({ vapidKey: "cle-serveur" });
    await p;
    expect(navigateur.vapidKey).toBe("cle-serveur");
    expect(service.etat()).toBe("inactif");
  });

  it("clé absente côté serveur ou serveur injoignable : push désactivés, sans erreur", async () => {
    navigateur.vapidKey = "";
    let p = service.initialiser("camille@exemple.fr");
    http.expectOne("/api/utilisateur/camille@exemple.fr/notifications/push-config").flush({ vapidKey: "" });
    await p;
    expect(service.etat()).toBe("indisponible");
    p = service.initialiser("camille@exemple.fr");
    http.expectOne("/api/utilisateur/camille@exemple.fr/notifications/push-config").flush("x", { status: 500, statusText: "KO" });
    await p;
    expect(service.etat()).toBe("indisponible");
  });

  it("ne demande jamais la permission à l'initialisation", async () => {
    let demandee = false;
    navigateur.demander = async () => {
      demandee = true;
      return "granted";
    };
    await service.initialiser();
    expect(service.etat()).toBe("inactif");
    expect(demandee).toBe(false);
  });

  it("signale un blocage du navigateur", async () => {
    permission = "denied";
    await service.initialiser();
    expect(service.etat()).toBe("refuse");
  });

  it("active : permission, jeton enregistré côté serveur et mémorisé", async () => {
    permission = "granted";
    const p = service.activer("camille@exemple.fr");
    await new Promise(r => setTimeout(r));
    const req = http.expectOne(base);
    expect(req.request.method).toBe("PUT");
    expect(req.request.body).toEqual({ token: "jeton-1" });
    req.flush(null);
    await p;
    expect(service.etat()).toBe("actif");
    expect(stock).toBe("jeton-1");
  });

  it("n'enregistre rien si la permission est refusée", async () => {
    permission = "denied";
    await service.activer("camille@exemple.fr");
    http.expectNone(base);
    expect(service.etat()).toBe("refuse");
  });

  it("revient à inactif si l'enregistrement échoue", async () => {
    permission = "granted";
    const p = service.activer("camille@exemple.fr").catch(e => e);
    await new Promise(r => setTimeout(r));
    http.expectOne(base).flush("erreur", { status: 500, statusText: "KO" });
    expect((await p).message).toBe("activation-impossible");
    expect(service.etat()).toBe("inactif");
    expect(stock).toBeNull();
  });

  it("désactive : jeton retiré du serveur et de l'appareil", async () => {
    permission = "granted";
    stock = "jeton-1";
    await service.initialiser();
    expect(service.etat()).toBe("actif");
    const p = service.desactiver("camille@exemple.fr");
    await new Promise(r => setTimeout(r));
    const req = http.expectOne(base + "/delete");
    expect(req.request.body).toEqual({ token: "jeton-1" });
    req.flush(null);
    await p;
    expect(service.etat()).toBe("inactif");
    expect(stock).toBeNull();
  });

  it("propose une seule fois l'activation à la première visite", async () => {
    await service.preparerInvitation();
    expect(service.invitation()).toBe(true);
    service.refuserInvitation();
    expect(service.invitation()).toBe(false);
    await service.preparerInvitation();
    expect(service.invitation()).toBe(false);
  });

  it("ne propose rien si c'est bloqué, déjà actif ou indisponible", async () => {
    permission = "denied";
    await service.preparerInvitation();
    expect(service.invitation()).toBe(false);
    permission = "granted";
    stock = "jeton-1";
    await service.preparerInvitation();
    expect(service.invitation()).toBe(false);
    navigateur.vapidKey = "";
    stock = null;
    await service.preparerInvitation();
    expect(service.invitation()).toBe(false);
  });

  it("« Activer » mémorise la réponse et demande la permission au clic", async () => {
    permission = "granted";
    await service.preparerInvitation();
    const p = service.accepterInvitation("camille@exemple.fr");
    expect(vue).toBe(true);
    expect(service.invitation()).toBe(false);
    await new Promise(r => setTimeout(r));
    http.expectOne(base).flush(null);
    await p;
    expect(service.etat()).toBe("actif");
  });
});
