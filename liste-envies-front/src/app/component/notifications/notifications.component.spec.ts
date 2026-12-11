import { TestBed } from "@angular/core/testing";
import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { UserStore } from "../../state/app/user.store";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { provideRouter } from "@angular/router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Notification_type } from "../../state/app/notification.model";
import { NotificationsService } from "../../state/app/notifications.service";
import { NotificationsComponent } from "./notifications.component";

describe("NotificationsComponent (rendu)", () => {
  let fixture: any;
  let service: NotificationsService;

  const notif = (type: Notification_type, date: number, message = "Vélo") =>
    ({
      id: String(date),
      type,
      date,
      message,
      listId: "noel",
      listName: "Noël",
      actionUser: "a@b.fr",
      actionUserName: "Alice"
    }) as any;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [NotificationsComponent, NoopAnimationsModule],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(NotificationsService);
    fixture = TestBed.createComponent(NotificationsComponent);
  });

  afterEach(() => {
    vi.useRealTimers();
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

  it("sépare les non lues et l’historique, même à date égale", () => {
    service.add([{ ...notif(Notification_type.ADD_WISH, 2, "Lampe"), unread: false },
      { ...notif(Notification_type.ADD_WISH, 2, "Vélo"), id: "20", unread: true }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll("mat-list-item")).toHaveLength(2);
    expect(fixture.nativeElement.textContent).toMatch(/Non lues[\s\S]*Vélo[\s\S]*Historique[\s\S]*Lampe/);
  });

  it("ouvrir le panneau plus de 30 secondes ne déclenche aucune lecture", () => {
    service.add([{ ...notif(Notification_type.ADD_WISH, 2), unread: true }]);
    fixture.detectChanges();
    vi.advanceTimersByTime(65000);
    expect(fixture.nativeElement.querySelector(".notification-nouvelle")).toBeTruthy();
    TestBed.inject(HttpTestingController).expectNone(() => true);
  });

  it("un clic sur une notification sans destination ne transmet que son identifiant", () => {
    TestBed.inject(UserStore).update({ user: { email: "alice@example.test" } as any });
    const http = TestBed.inject(HttpTestingController);
    service.add([{ ...notif(Notification_type.DELETE_WISH, 2), unread: true },
      { ...notif(Notification_type.ADD_WISH, 1), unread: true }]);
    fixture.detectChanges();
    fixture.nativeElement.querySelector("mat-list-item").click();
    const req = http.expectOne(r => r.url.endsWith("/notifications/read-ids"));
    expect(req.request.body).toEqual(["2"]);
    req.flush(["2"]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll(".notification-nouvelle")).toHaveLength(1);
    http.verify();
  });
});
