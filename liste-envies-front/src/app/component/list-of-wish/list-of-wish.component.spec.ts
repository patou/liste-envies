import "../../testing/dom-polyfills";
import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { MatDialog } from "@angular/material/dialog";
import { MatSnackBar } from "@angular/material/snack-bar";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { NEVER } from "rxjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LoginPopUpService } from "../../service/login-pop-up.service";
import { UserAPIService } from "../../service/user-api.service";
import { WishListApiService } from "../../service/wish-list-api.service";
import { UserStore } from "../../state/app/user.store";
import { WishService } from "../../state/wishes/wish.service";
import { WishStore } from "../../state/wishes/wish.store";
import { By } from "@angular/platform-browser";
import { WishCardComponent } from "../wish-card/wish-card.component";
import { ListOfWishComponent } from "./list-of-wish.component";

describe("ListOfWishComponent + WishCard (rendu des envies et actions, API simulée)", () => {
  let fixture: any;
  let http: HttpTestingController;
  const dialog = { open: vi.fn() };
  const loginPopUp = { openLoginPopUp: vi.fn() };

  const el = () => fixture.nativeElement as HTMLElement;
  const cards = () => Array.from(el().querySelectorAll("app-wish-card"));
  const buttonByText = (t: string) =>
    Array.from(el().querySelectorAll("button")).find(b => b.textContent!.includes(t)) as HTMLButtonElement | undefined;

  async function render(user: any) {
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [ListOfWishComponent, NoopAnimationsModule],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        WishListApiService,
        UserAPIService,
        { provide: MatDialog, useValue: dialog },
        { provide: MatSnackBar, useValue: { open: vi.fn() } },
        { provide: LoginPopUpService, useValue: loginPopUp }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    if (user) TestBed.inject(UserStore).update({ user });
    TestBed.inject(WishStore).set([
      { id: 1, label: "Vélo bleu", listId: "noel", state: "ACTIVE", date: 3, canParticipate: true, userTake: [] },
      { id: 2, label: "Livre", listId: "noel", state: "ACTIVE", date: 2, canParticipate: true, userTake: [] },
      { id: 3, label: "Casque", listId: "noel", state: "ACTIVE", date: 1, canParticipate: true, userTake: [] },
      { id: 4, label: "Archive", listId: "noel", state: "ARCHIVED", date: 0 }
    ] as any);
    const wishService = TestBed.inject(WishService);
    wishService.displayActive();
    fixture = TestBed.createComponent(ListOfWishComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it("affiche une carte par envie active, dans une seule grille masonry, dans l'ordre de la liste", async () => {
    await render({ displayName: "Moi", email: "m@x.fr" });
    expect(cards().length).toBe(3);
    expect(el().querySelectorAll(".wish-grid").length).toBe(1);
    expect(el().querySelectorAll(".wishitems-columns").length).toBe(0);
    const grille = el().querySelector(".wish-grid")!;
    expect(Array.from(grille.children).map(c => c.tagName.toLowerCase())).toEqual(Array(3).fill("app-wish-card"));
    // ordre de la liste (date décroissante) conservé, y compris sur mobile
    expect(Array.from(grille.children).map(c => c.textContent!.match(/Vélo bleu|Livre|Casque/)?.[0])).toEqual(["Vélo bleu", "Livre", "Casque"]);
    const text = el().textContent!;
    expect(text).toContain("Vélo bleu");
    expect(text).toContain("Casque");
    expect(text).not.toContain("Archive");
  });

  it("l'envie ciblée (lien de notification) est défilée à l'écran et ses commentaires ouverts", async () => {
    const scroll = vi.fn();
    (Element.prototype as any).scrollIntoView = scroll;
    await render({ displayName: "Moi", email: "m@x.fr" });
    fixture.componentRef.setInput("envieAOuvrir", 2);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const carte = el().querySelector('[data-wish-id="2"]') as HTMLElement;
    expect(carte).toBeTruthy();
    expect(scroll).toHaveBeenCalled();
    const carte2 = fixture.debugElement.queryAll(By.directive(WishCardComponent))
      .find((d: any) => d.componentInstance.wishItem().id === 2)!.componentInstance;
    expect(carte2.commentExpanded).toBe(true);
    const carte1 = fixture.debugElement.queryAll(By.directive(WishCardComponent))
      .find((d: any) => d.componentInstance.wishItem().id === 1)!.componentInstance;
    expect(carte1.commentExpanded).toBe(false);
  });

  it("clic sur « je souhaite l'offrir » (connecté) : appel PUT give puis carte mise à jour", async () => {
    await render({ displayName: "Moi", email: "m@x.fr" });
    const give = buttonByText("je souhaite l'offrir");
    expect(give).toBeTruthy();
    give!.click();
    const req = http.expectOne(r => r.url.includes("/give/") && r.method === "PUT");
    req.flush({ id: 1, label: "Vélo bleu", listId: "noel", state: "ACTIVE", given: true, userGiven: true, userTake: [{ name: "Moi" }] });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(TestBed.inject(WishStore).getValue().entities![1]?.given).toBe(true);
    http.verify();
  });

  it("clic sur « je souhaite l'offrir » (non connecté) : demande la connexion sans appel API", async () => {
    loginPopUp.openLoginPopUp.mockReturnValue(NEVER);
    await render(null);
    const give = buttonByText("je souhaite l'offrir");
    give!.click();
    expect(loginPopUp.openLoginPopUp).toHaveBeenCalled();
    http.expectNone(r => r.url.includes("/give/"));
  });

  it("le tri s'applique à toute la liste, pas colonne par colonne (titre A-Z puis Z-A)", async () => {
    await render({ displayName: "Moi", email: "m@x.fr" });
    const wishService = TestBed.inject(WishService);
    const titres = () => cards().map(c => {
      const titre = c.querySelector(".wish-title")!.cloneNode(true) as HTMLElement;
      titre.querySelector(".titre-emoji")?.remove(); // l'emoji au début du titre ne fait pas partie du libellé
      return titre.textContent!.trim();
    });
    const rafraichir = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    wishService.setOrderBy("label", "+");
    await rafraichir();
    // 3 colonnes : l'ordre de lecture colonne par colonne est l'ordre du tri
    expect(titres()).toEqual(["Casque", "Livre", "Vélo bleu"]);
    wishService.setOrderBy("label", "-");
    await rafraichir();
    expect(titres()).toEqual(["Vélo bleu", "Livre", "Casque"]);
  });
});
