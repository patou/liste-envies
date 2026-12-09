import { TestBed } from "@angular/core/testing";
import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { beforeEach, describe, expect, it } from "vitest";
import { UserStore } from "../../state/app/user.store";
import { NavigateurPush, PushNotificationsService } from "../../service/push-notifications.service";
import { NotificationActivationComponent } from "./notification-activation.component";

describe("NotificationActivationComponent (volet notifications)", () => {
  let fixture: any;
  let http: HttpTestingController;
  let push: PushNotificationsService;
  let permission: NotificationPermission;
  const prefsUrl = "/api/utilisateur/camille@exemple.fr/notifications/preferences";
  const tick = () => new Promise(r => setTimeout(r));

  const navigateur = (): NavigateurPush => ({
    vapidKey: "cle",
    pris: async () => true,
    permission: () => permission,
    demander: async () => permission,
    obtenirJeton: async () => "jeton",
    supprimerJeton: async () => {},
    lire: () => null,
    ecrire: () => {},
    invitationVue: () => false,
    marquerInvitationVue: () => {}
  });

  const monter = async (frequence: string, perm: NotificationPermission = "default") => {
    permission = perm;
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [NotificationActivationComponent, NoopAnimationsModule],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    TestBed.inject(UserStore).update({ user: { email: "camille@exemple.fr" } as any });
    http = TestBed.inject(HttpTestingController);
    push = TestBed.inject(PushNotificationsService);
    push.navigateur = navigateur();
    fixture = TestBed.createComponent(NotificationActivationComponent);
    fixture.detectChanges();
    await tick();
    await tick();
    http.expectOne(prefsUrl).flush({ digestFrequency: frequence, digestTypes: ["ADD_NOTE"] });
    await tick();
    fixture.detectChanges();
  };
  const q = (id: string) => fixture.nativeElement.querySelector(`[data-testid=${id}]`);

  beforeEach(() => {
    permission = "default";
  });

  it("push et mail désactivés : un texte et un bouton pour chacun", async () => {
    await monter("NEVER");
    expect(q("activation-push-bouton")).not.toBeNull();
    expect(q("activation-mail-bouton")).not.toBeNull();
  });

  it("tout est activé : seulement le lien vers « Mes notifications »", async () => {
    permission = "granted";
    await monter("DAILY", "granted");
    push.etat.set("actif");
    fixture.detectChanges();
    expect(q("activation-push-bouton")).toBeNull();
    expect(q("activation-mail-bouton")).toBeNull();
    expect(q("activation-gerer")).not.toBeNull();
  });

  it("navigateur bloqué : texte sans bouton", async () => {
    await monter("DAILY", "denied");
    expect(q("activation-push-bloque")).not.toBeNull();
    expect(q("activation-push-bouton")).toBeNull();
    expect(q("activation-mail")).toBeNull();
    expect(q("activation-gerer")).not.toBeNull();
  });

  it("boutons présents : pas de lien de gestion", async () => {
    await monter("NEVER");
    expect(q("activation-gerer")).toBeNull();
  });

  it("« Réactiver le mail » repasse le récapitulatif en quotidien", async () => {
    await monter("NEVER", "denied");
    const promesse = fixture.componentInstance.reactiverMail();
    http.expectOne(prefsUrl).flush({ digestFrequency: "NEVER", digestTypes: ["ADD_NOTE"] });
    await fixture.whenStable();
    const put = http.expectOne(r => r.method === "PUT" && r.url === prefsUrl);
    expect(put.request.body).toEqual({ digestFrequency: "DAILY", digestTypes: ["ADD_NOTE"] });
    put.flush({ digestFrequency: "DAILY", digestTypes: ["ADD_NOTE"] });
    await promesse;
    fixture.detectChanges();
    expect(q("activation-mail")).toBeNull();
  });

  it("« Activer les notifications » enregistre le jeton", async () => {
    await monter("DAILY");
    permission = "granted";
    const p = fixture.componentInstance.activerPush();
    await tick();
    http.expectOne("/api/utilisateur/camille@exemple.fr/notifications/push-token").flush(null);
    await p;
    expect(push.etat()).toBe("actif");
  });
});
