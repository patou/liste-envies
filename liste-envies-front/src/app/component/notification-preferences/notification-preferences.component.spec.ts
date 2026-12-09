import { TestBed } from "@angular/core/testing";
import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { MatDialogRef } from "@angular/material/dialog";
import { beforeEach, describe, expect, it } from "vitest";
import { UserStore } from "../../state/app/user.store";
import { NotificationPreferencesComponent } from "./notification-preferences.component";

describe("NotificationPreferencesComponent (récapitulatif par e-mail)", () => {
  let fixture: any;
  let http: HttpTestingController;
  const url = "/api/utilisateur/camille@exemple.fr/notifications/preferences";

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [NotificationPreferencesComponent, NoopAnimationsModule],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MatDialogRef, useValue: { close: () => {} } }
      ]
    });
    TestBed.inject(UserStore).update({ user: { email: "camille@exemple.fr" } as any });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(NotificationPreferencesComponent);
    fixture.detectChanges();
  });

  const charger = (p = { digestFrequency: "DAILY", digestTypes: ["ADD_NOTE", "ADD_WISH"] }) => {
    http.expectOne(url).flush(p);
    fixture.detectChanges();
  };

  it("charge les préférences du serveur et les affiche", () => {
    charger();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain("Récapitulatif par e-mail");
    expect(el.textContent).toContain("Tous les jours (8 h)");
    expect(el.querySelector("[data-testid=prefs-type-ADD_NOTE] input")!.hasAttribute("checked") ||
      (el.querySelector("[data-testid=prefs-type-ADD_NOTE] input") as HTMLInputElement).checked).toBe(true);
    expect((el.querySelector("[data-testid=prefs-type-NEW_LIST] input") as HTMLInputElement).checked).toBe(false);
  });

  it("changer la fréquence enregistre tout de suite (PUT) avec les types actuels", () => {
    charger();
    fixture.componentInstance.changerFrequence("WEEKLY");
    const req = http.expectOne(url);
    expect(req.request.method).toBe("PUT");
    expect(req.request.body).toEqual({ digestFrequency: "WEEKLY", digestTypes: ["ADD_NOTE", "ADD_WISH"] });
    req.flush({ digestFrequency: "WEEKLY", digestTypes: ["ADD_NOTE", "ADD_WISH"] });
    expect(fixture.componentInstance.prefs().digestFrequency).toBe("WEEKLY");
  });

  it("cocher / décocher un type met à jour la liste envoyée", () => {
    charger();
    fixture.componentInstance.changerType("ADD_WISH", false);
    let req = http.expectOne(url);
    expect(req.request.body.digestTypes).toEqual(["ADD_NOTE"]);
    req.flush({ digestFrequency: "DAILY", digestTypes: ["ADD_NOTE"] });
    fixture.componentInstance.changerType("GIVEN_WISH", true);
    req = http.expectOne(url);
    expect(req.request.body.digestTypes).toEqual(["ADD_NOTE", "GIVEN_WISH"]);
    req.flush({ digestFrequency: "DAILY", digestTypes: ["ADD_NOTE", "GIVEN_WISH"] });
  });

  it("« Jamais » désactive les cases des types", () => {
    charger({ digestFrequency: "NEVER", digestTypes: ["ADD_NOTE"] });
    const input = fixture.nativeElement.querySelector("[data-testid=prefs-type-ADD_NOTE] input") as HTMLInputElement;
    expect(input.disabled).toBe(true);
  });

  it("testerPush : POST sur push-test puis affiche le message du serveur", () => {
    charger();
    fixture.componentInstance.testerPush();
    const req = http.expectOne("/api/utilisateur/camille@exemple.fr/notifications/push-test");
    expect(req.request.method).toBe("POST");
    req.flush({ envoye: true, appareils: 1, message: "Notification de test envoyée (1 appareil)." });
    expect(fixture.componentInstance.messageTestPush()).toContain("envoyée");
    expect(fixture.componentInstance.testPushEnCours()).toBe(false);
  });

  it("testerPush : erreur serveur, message générique", () => {
    charger();
    fixture.componentInstance.testerPush();
    http.expectOne("/api/utilisateur/camille@exemple.fr/notifications/push-test").flush("x", { status: 500, statusText: "KO" });
    expect(fixture.componentInstance.messageTestPush()).toContain("Réessayez");
  });

  it("une erreur d'enregistrement revient à l'état précédent et affiche un message", () => {
    charger();
    fixture.componentInstance.changerFrequence("NEVER");
    http.expectOne(url).flush("erreur", { status: 500, statusText: "KO" });
    fixture.detectChanges();
    expect(fixture.componentInstance.prefs().digestFrequency).toBe("DAILY");
    expect(fixture.nativeElement.querySelector("[data-testid=prefs-erreur]")).not.toBeNull();
  });

  it("une erreur de chargement affiche un message", () => {
    http.expectOne(url).flush("erreur", { status: 500, statusText: "KO" });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector("[data-testid=prefs-erreur]")).not.toBeNull();
  });

  it("bouton d'activation des notifications sur l'appareil selon l'état du push", () => {
    charger();
    const push = fixture.componentInstance.push;
    const el: HTMLElement = fixture.nativeElement;
    push.etat.set("indisponible");
    fixture.detectChanges();
    expect(el.querySelector("[data-testid=push-indisponible]")).not.toBeNull();
    expect(el.querySelector("[data-testid=push-activer]")).toBeNull();
    push.etat.set("inactif");
    fixture.detectChanges();
    expect(el.querySelector("[data-testid=push-activer]")).not.toBeNull();
    push.etat.set("actif");
    fixture.detectChanges();
    expect(el.querySelector("[data-testid=push-desactiver]")).not.toBeNull();
    push.etat.set("refuse");
    fixture.detectChanges();
    expect(el.querySelector("[data-testid=push-refuse]")).not.toBeNull();
  });
});
