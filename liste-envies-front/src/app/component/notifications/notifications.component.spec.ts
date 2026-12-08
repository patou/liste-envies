import { TestBed } from "@angular/core/testing";
import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { UserStore } from "../../state/app/user.store";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { provideRouter } from "@angular/router";
import { beforeEach, describe, expect, it } from "vitest";
import { Notification_type } from "../../state/app/notification.model";
import { NotificationsService } from "../../state/app/notifications.service";
import { NotificationsComponent } from "./notifications.component";

describe("NotificationsComponent (rendu)", () => {
  let fixture: any;
  let service: NotificationsService;

  const notif = (type: Notification_type, date: number, message = "Vélo") =>
    ({
      type,
      date,
      message,
      listId: "noel",
      listName: "Noël",
      actionUser: "a@b.fr",
      actionUserName: "Alice"
    }) as any;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [NotificationsComponent, NoopAnimationsModule],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(NotificationsService);
    fixture = TestBed.createComponent(NotificationsComponent);
  });

  it("sans notification : aucun élément de liste", () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll("mat-list-item").length).toBe(0);
  });

  it("affiche une entrée par notification avec l'auteur, la liste et le message", () => {
    service.add([
      notif(Notification_type.ADD_WISH, 1),
      notif(Notification_type.UPDATE_WISH, 2, "Livre")
    ]);
    fixture.detectChanges();
    const items: HTMLElement[] = Array.from(
      fixture.nativeElement.querySelectorAll("mat-list-item")
    );
    expect(items.length).toBe(2);
    const text = fixture.nativeElement.textContent;
    expect(text).toContain("Alice");
    expect(text).toContain("Noël");
    expect(text).toContain("Livre");
  });

  it("les notifications reçues ensuite apparaissent après détection de changement", () => {
    fixture.detectChanges();
    service.add([notif(Notification_type.ADD_WISH, 5)]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll("mat-list-item").length).toBe(1);
  });

  it("un clic dans la liste émet onSelect", () => {
    fixture.detectChanges();
    let emitted = 0;
    fixture.componentInstance.onSelect.subscribe(() => emitted++);
    fixture.nativeElement.querySelector("mat-nav-list").click();
    expect(emitted).toBe(1);
  });

  it("sans notification non lue : pas de titres, rien n'est mis en avant, pas d'appel serveur", () => {
    const http = TestBed.inject(HttpTestingController);
    service.add([notif(Notification_type.ADD_WISH, 1)]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector("[data-testid=notifications-nouvelles]")).toBeNull();
    expect(fixture.nativeElement.querySelector(".notification-nouvelle")).toBeNull();
    http.expectNone(() => true);
  });

  it("à l'ouverture : les non lues sont mises en avant sous « Nouvelles », les autres sous « Déjà vues », puis tout est marqué lu", () => {
    TestBed.inject(UserStore).update({ user: { email: "camille@exemple.fr" } as any });
    const http = TestBed.inject(HttpTestingController);
    service.add([
      { ...notif(Notification_type.ADD_WISH, 1, "Ancienne"), unread: false },
      { ...notif(Notification_type.ADD_WISH, 2, "Récente A"), unread: true },
      { ...notif(Notification_type.ADD_WISH, 3, "Récente B"), unread: true }
    ]);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector("[data-testid=notifications-nouvelles]")!.textContent).toContain("Nouvelles (2)");
    expect(el.querySelector("[data-testid=notifications-vues]")!.textContent).toContain("Déjà vues");
    const items = Array.from(el.querySelectorAll("mat-list-item"));
    expect(items.map(i => i.classList.contains("notification-nouvelle"))).toEqual([true, true, false]);
    // serveur prévenu avec la date de la plus récente non lue
    const req = http.expectOne(r => r.urlWithParams.includes("/notifications/seen?upTo=3"));
    expect(req.request.method).toBe("POST");
    req.flush(null);
    // les non lues restent mises en avant pendant la visite, même après le marquage
    fixture.detectChanges();
    expect(Array.from(el.querySelectorAll("mat-list-item")).filter(i => i.classList.contains("notification-nouvelle")).length).toBe(2);
  });

  it("une notification qui arrive pendant que le panneau est ouvert est elle aussi mise en avant puis marquée lue", () => {
    TestBed.inject(UserStore).update({ user: { email: "camille@exemple.fr" } as any });
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    service.add([{ ...notif(Notification_type.ADD_WISH, 9, "Arrive"), unread: true }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll(".notification-nouvelle").length).toBe(1);
    http.expectOne(r => r.urlWithParams.includes("upTo=9")).flush(null);
  });

  it("panneau fermé (ouvert = false) : rien n'est marqué lu ; à l'ouverture, les non lues sont lues et mises en avant", () => {
    TestBed.inject(UserStore).update({ user: { email: "camille@exemple.fr" } as any });
    const http = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput("ouvert", false);
    service.add([{ ...notif(Notification_type.ADD_WISH, 7, "Récente"), unread: true }]);
    fixture.detectChanges();
    http.expectNone(() => true);
    expect(fixture.nativeElement.querySelector(".notification-nouvelle")).toBeNull();

    fixture.componentRef.setInput("ouvert", true);
    fixture.detectChanges();
    http.expectOne(r => r.urlWithParams.includes("upTo=7")).flush(null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll(".notification-nouvelle").length).toBe(1);

    // fermer puis rouvrir : plus rien de nouveau, plus de mise en avant
    fixture.componentRef.setInput("ouvert", false);
    fixture.detectChanges();
    fixture.componentRef.setInput("ouvert", true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector(".notification-nouvelle")).toBeNull();
    http.expectNone(() => true);
  });

  it("« Tout marquer comme lu » retire la mise en avant et le bouton disparaît, sans fermer le panneau", () => {
    TestBed.inject(UserStore).update({ user: { email: "camille@exemple.fr" } as any });
    const http = TestBed.inject(HttpTestingController);
    service.add([{ ...notif(Notification_type.ADD_WISH, 5, "Récente"), unread: true }]);
    fixture.detectChanges();
    http.expectOne(r => r.urlWithParams.includes("/notifications/seen")).flush(null);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelectorAll(".notification-nouvelle").length).toBe(1);
    const bouton = el.querySelector<HTMLButtonElement>("[data-testid=tout-marquer-lu]");
    expect(bouton).toBeTruthy();
    let emitted = 0;
    fixture.componentInstance.onSelect.subscribe(() => emitted++);
    bouton!.click();
    fixture.detectChanges();
    expect(el.querySelector(".notification-nouvelle")).toBeNull();
    expect(el.querySelector("[data-testid=tout-marquer-lu]")).toBeNull();
    expect(el.querySelector("[data-testid=notifications-nouvelles]")).toBeNull();
    // le clic sur le bouton ne ferme pas le panneau
    expect(emitted).toBe(0);
  });
});
