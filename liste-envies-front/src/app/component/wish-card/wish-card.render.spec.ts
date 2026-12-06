import "../../testing/dom-polyfills";
import { provideHttpClient } from "@angular/common/http";
import { provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { MatDialog } from "@angular/material/dialog";
import { MatSnackBar } from "@angular/material/snack-bar";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { provideRouter } from "@angular/router";
import { of } from "rxjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LoginPopUpService } from "../../service/login-pop-up.service";
import { UserAPIService } from "../../service/user-api.service";
import { WishListApiService } from "../../service/wish-list-api.service";
import { WishService } from "../../state/wishes/wish.service";
import { WishCardComponent } from "./wish-card.component";

describe("WishCardComponent : rendu réel selon les droits (entrée wishItem via setInput) ; WishService espionné", () => {
  const dialog = { open: vi.fn() };
  let wishService: WishService;
  let fixture: any;
  const root = () => fixture.nativeElement as HTMLElement;
  const text = () => root().textContent!.replace(/\s+/g, " ");
  const btn = (t: string) =>
    Array.from(root().querySelectorAll("button")).find(b => b.textContent!.includes(t)) as HTMLButtonElement | undefined;

  async function show(wish: any, readOnly = false) {
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [WishCardComponent, NoopAnimationsModule],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        WishListApiService,
        UserAPIService,
        { provide: MatDialog, useValue: dialog },
        { provide: MatSnackBar, useValue: { open: vi.fn() } },
        { provide: LoginPopUpService, useValue: {} }
      ]
    });
    wishService = TestBed.inject(WishService);
    vi.spyOn(wishService, "give").mockImplementation(() => undefined as any);
    vi.spyOn(wishService, "cancelGive").mockImplementation(() => undefined as any);
    vi.spyOn(wishService, "archive").mockImplementation(() => undefined as any);
    vi.spyOn(wishService, "remove").mockImplementation(() => undefined as any);
    fixture = TestBed.createComponent(WishCardComponent);
    fixture.componentRef.setInput("wishItem", wish);
    fixture.componentRef.setInput("readOnly", readOnly);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const base = { id: 7, listId: "noel", label: "Vélo bleu", price: "250", date: 1700000000000, owner: { name: "Marie", email: "m@x.fr" } };

  it("contenu : titre, prix, propriétaire, note (icône), liens d'achat, images numérotées", async () => {
    await show({
      ...base,
      rating: 5,
      urls: [{ name: "Amazon", url: "https://amazon.fr/p" }, { url: "https://b.fr" }],
      pictures: ["http://i/1.png", "http://i/2.png"]
    });
    expect(text()).toContain("Vélo bleu");
    expect(text()).toContain("250");
    expect(text()).toContain("Marie");
    expect(root().querySelector("app-rating mat-icon")!.getAttribute("fonticon")).toBe("fa-heart");
    const links = Array.from(root().querySelectorAll("a.link-chips")) as HTMLAnchorElement[];
    expect(links.map(l => l.getAttribute("href"))).toEqual(["https://amazon.fr/p", "https://b.fr"]);
    expect(text()).toContain("lien pour acheter");
    expect(text()).toContain("Liens :");
    expect(text()).toContain("1 / 2");
  });

  it("participant, envie libre : bouton « je souhaite l'offrir » -> give(envie) ; pas de bouton Modifier", async () => {
    const wish = { ...base, canParticipate: true, given: false, allreadyGiven: false, userTake: [] };
    await show(wish);
    expect(btn("Modifier")).toBeUndefined();
    btn("je souhaite l'offrir")!.click();
    expect(wishService.give).toHaveBeenCalledWith(7, wish);
  });

  it("participant ayant déjà pris l'envie : « Annuler ma participation » -> cancelGive ; pas de bouton d'offre", async () => {
    const wish = { ...base, canParticipate: true, given: true, userGiven: true, userTake: [{ name: "Moi", email: "moi@x.fr" }] };
    await show(wish);
    expect(btn("je souhaite l'offrir")).toBeUndefined();
    btn("Annuler ma participation")!.click();
    expect(wishService.cancelGive).toHaveBeenCalledWith(7, wish);
    expect(text()).toContain("Moi");
  });

  it("envie offerte par un autre : « Je souhaite participer » -> give", async () => {
    const wish = { ...base, canParticipate: true, given: true, userGiven: false, userTake: [{ name: "Paul", email: "p@x.fr" }] };
    await show(wish);
    btn("Je souhaite participer")!.click();
    expect(wishService.give).toHaveBeenCalledWith(7, wish);
    expect(btn("je souhaite l'offrir")).toBeUndefined();
  });

  it("propriétaire : bouton Modifier ouvre la boîte d'édition avec l'envie ; pas de bouton d'offre", async () => {
    const wish = { ...base, canEdit: true };
    dialog.open.mockReturnValue({ afterClosed: () => of(undefined) });
    await show(wish);
    expect(btn("je souhaite l'offrir")).toBeUndefined();
    btn("Modifier")!.click();
    expect(dialog.open).toHaveBeenCalled();
    expect(dialog.open.mock.calls[0][1].data).toBe(wish);
  });

  it("lecture seule (panier/archives) : les boutons d'action sont désactivés et sans effet", async () => {
    await show({ ...base, canEdit: true, canParticipate: true, given: false, allreadyGiven: false }, true);
    expect(btn("Modifier")!.disabled).toBe(true);
    expect(btn("je souhaite l'offrir")!.disabled).toBe(true);
    btn("je souhaite l'offrir")!.click();
    expect(wishService.give).not.toHaveBeenCalled();
  });

  it("suggestion : pictogramme d'avertissement désactivé affiché ; envie déjà offerte (allreadyGiven) : pas de bouton d'offre", async () => {
    await show({ ...base, suggest: true, canParticipate: true, allreadyGiven: true });
    expect(root().querySelector("button[disabled] mat-icon")).not.toBeNull();
    expect(btn("je souhaite l'offrir")).toBeUndefined();
  });

  it("commentaires : affichés après ouverture du panneau avec leur auteur", async () => {
    await show({
      ...base,
      canParticipate: true,
      comments: [{ text: "Bonne idée", from: { name: "Léa", email: "l@x.fr" }, date: 1700000000000 }]
    });
    const header = root().querySelector("mat-expansion-panel-header") as HTMLElement;
    header.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain("Bonne idée");
    expect(text()).toContain("Léa");
    expect(root().querySelector("app-html-editor")).not.toBeNull();
  });
  async function ouvrirCommentaires() {
    (root().querySelector("mat-expansion-panel-header") as HTMLElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }
  const choix = () =>
    Array.from(root().querySelectorAll(".comment-audience mat-radio-button")).map(r => r.textContent!.trim());

  it("sélecteur d'audience d'un bénéficiaire : seulement « membres et bénéficiaires » et « juste les bénéficiaires », par défaut membres et bénéficiaires", async () => {
    await show({ ...base, canComment: true, canParticipate: false, comments: [] });
    await ouvrirCommentaires();
    expect(choix()).toEqual(["Les membres et les bénéficiaires", "Juste les bénéficiaires"]);
    expect(choix()).not.toContain("Juste les membres");
    const coche = root().querySelector(".comment-audience mat-radio-button.mat-mdc-radio-checked");
    expect(coche!.textContent!.trim()).toBe("Les membres et les bénéficiaires");
    // une audience « juste les membres » restée en mémoire ne s'applique pas à un bénéficiaire
    fixture.componentInstance.audienceCommentaire = "PARTICIPANTS";
    expect(fixture.componentInstance.audienceChoisie()).toBe("ALL");
  });

  it("sélecteur d'audience d'un membre : les trois choix, par défaut juste les membres", async () => {
    await show({ ...base, canComment: true, canParticipate: true, comments: [] });
    await ouvrirCommentaires();
    expect(choix()).toEqual(["Juste les membres", "Les membres et les bénéficiaires", "Juste les bénéficiaires"]);
    const coche = root().querySelector(".comment-audience mat-radio-button.mat-mdc-radio-checked");
    expect(coche!.textContent!.trim()).toBe("Juste les membres");
  });

  it("sélecteur : « Juste ceux qui offrent » seulement pour un membre qui offre cette envie, jamais pour un bénéficiaire", async () => {
    await show({ ...base, canComment: true, canParticipate: true, userGiven: true, comments: [] });
    await ouvrirCommentaires();
    expect(choix()).toEqual([
      "Juste les membres",
      "Les membres et les bénéficiaires",
      "Juste les bénéficiaires",
      "Juste ceux qui offrent"
    ]);
    // un membre qui n'offre pas ne voit pas l'option
    await show({ ...base, canComment: true, canParticipate: true, userGiven: false, comments: [] });
    await ouvrirCommentaires();
    expect(choix()).not.toContain("Juste ceux qui offrent");
    // un bénéficiaire non plus, même si userGiven est vrai
    await show({ ...base, canComment: true, canParticipate: false, userGiven: true, comments: [] });
    await ouvrirCommentaires();
    expect(choix()).not.toContain("Juste ceux qui offrent");
  });

  it("sans photo : emoji sur fond coloré (choix automatique d'après le titre), pas d'image", async () => {
    await show({ ...base, label: "Casque audio", pictures: [] });
    const tuile = root().querySelector(".emoji-tile") as HTMLElement;
    expect(tuile).not.toBeNull();
    expect(tuile.textContent).toContain("🎧");
    expect(tuile.style.background).toMatch(/rgb|hsl/);
    expect(root().querySelector("img.border, img.fixed")).toBeNull();
  });

  it("sans photo : le choix manuel du propriétaire l'emporte ; titre inconnu : 🎁", async () => {
    await show({ ...base, label: "Casque audio", emoji: "🐶" });
    expect(root().querySelector(".emoji-tile")!.textContent).toContain("🐶");
    await show({ ...base, label: "Zzzz qqqq", pictures: undefined });
    expect(root().querySelector(".emoji-tile")!.textContent).toContain("🎁");
  });

  it("avec photo : aucune tuile emoji, la carte est inchangée", async () => {
    await show({ ...base, pictures: ["http://i/1.png"] });
    expect(root().querySelector(".emoji-tile")).toBeNull();
    expect(root().querySelector("img.border, img.fixed")).not.toBeNull();
  });

  it("l'emoji est au début du titre, avec ou sans photo, et le choix manuel l'emporte", async () => {
    await show({ ...base, label: "Raquette de tennis", pictures: ["http://i/1.png"] });
    expect(root().querySelector("[data-testid=titre-emoji]")!.textContent).toContain("🎾");
    expect(root().querySelector(".wish-title")!.textContent).toContain("Raquette de tennis");
    await show({ ...base, label: "Raquette de tennis", pictures: undefined, emoji: "🎵" });
    expect(root().querySelector("[data-testid=titre-emoji]")!.textContent).toContain("🎵");
  });

  it("image qui ne charge pas : elle disparaît et la tuile emoji prend sa place", async () => {
    await show({ ...base, label: "Raquette de tennis", pictures: ["http://i/cassee.png"] });
    const img = root().querySelector("img.border") as HTMLImageElement;
    expect(root().querySelector(".emoji-tile")).toBeNull();
    img.dispatchEvent(new Event("error"));
    fixture.detectChanges();
    expect(root().querySelector("img.border, img.fixed")).toBeNull();
    expect(root().querySelector(".emoji-tile")!.textContent).toContain("🎾");
  });

  it("plusieurs images : seule celle qui est cassée est retirée", async () => {
    await show({ ...base, pictures: ["http://i/1.png", "http://i/2.png", "http://i/3.png"] });
    const imgs = () => Array.from(root().querySelectorAll("img.fixed")) as HTMLImageElement[];
    expect(imgs().length).toBe(3);
    imgs()[1].dispatchEvent(new Event("error"));
    fixture.detectChanges();
    expect(imgs().map(i => i.getAttribute("src"))).toEqual(["http://i/1.png", "http://i/3.png"]);
  });
});
