import { TestBed } from "@angular/core/testing";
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
      providers: [provideRouter([])]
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
});
