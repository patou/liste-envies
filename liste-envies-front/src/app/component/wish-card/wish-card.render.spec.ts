import { ChangeDetectorRef } from "@angular/core";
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
import { AuthService } from "../../service/auth.service";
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
  it("commentaires : étiquette de visibilité dans la bulle, nom, date et « Répondre » en dessous, mes messages à droite", async () => {
    (AuthService as any).currentUser = { email: "moi@x.fr" };
    await show({
      ...base,
      canParticipate: true,
      canComment: true,
      comments: [
        { id: "c1", text: "Entre nous", type: "PARTICIPANTS", from: { name: "Léa", email: "l@x.fr" }, date: 1700000000000 },
        { id: "c2", text: "Pour Marie aussi", type: "ALL", from: { name: "Moi", email: "moi@x.fr" }, date: 1700000100000 },
        { id: "c3", text: "Entre owners", type: "OWNERS", from: { name: "Marie", email: "m@x.fr" }, date: 1700000200000 }
      ]
    });
    (root().querySelector("mat-expansion-panel-header") as HTMLElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const items = Array.from(root().querySelectorAll(".comment_item")) as HTMLElement[];
    expect(items.map(i => i.querySelector("[data-testid=comment-label]")!.textContent!.trim())).toEqual([
      "lock Juste les membres",
      "groups Membres et bénéficiaires",
      "person Juste les bénéficiaires"
    ]);
    // deux couleurs : privé (membres seuls) et visible (les bénéficiaires lisent)
    expect(items.map(i => i.dataset["couleur"])).toEqual(["prive", "visible", "visible"]);
    // mes messages à droite
    expect(items.map(i => i.classList.contains("mine"))).toEqual([false, true, false]);
    // le nom, la date et « Répondre » sont sous la bulle, pas dedans
    for (const item of items) {
      const bulle = item.querySelector(".comment_content")!;
      const pied = item.querySelector(".comment_meta")!;
      expect(bulle.contains(pied)).toBe(false);
      expect(bulle.querySelector(".comment_author")).toBeNull();
      expect(pied.querySelector(".comment_author")).not.toBeNull();
      expect(pied.querySelector("app-avatar")).not.toBeNull();
      expect(pied.querySelector("[data-testid=comment-reply]")).not.toBeNull();
    }
    expect(items[0].querySelector(".comment_meta")!.textContent).toContain("Léa");
    (AuthService as any).currentUser = undefined;
  });

  it("« Répondre » sous tous les commentaires visibles, et la réponse s'affiche dans le champ de saisie avec Annuler", async () => {
    (AuthService as any).currentUser = { email: "moi@x.fr" };
    await show({
      ...base,
      canParticipate: true,
      canComment: true,
      comments: [
        { id: "legacy-1", text: "Ancien", type: "ALL", from: { name: "Léa", email: "l@x.fr" }, date: 1700000000000 },
        { id: "c2", text: "Le mien", type: "PARTICIPANTS", from: { name: "Moi", email: "moi@x.fr" }, date: 1700000100000 }
      ]
    });
    await ouvrirCommentaires();
    const boutons = Array.from(root().querySelectorAll("[data-testid=comment-reply]")) as HTMLElement[];
    expect(boutons.length).toBe(2);
    expect(root().querySelector("[data-testid=reply-banner]")).toBeNull();
    boutons[0].click();
    fixture.detectChanges();
    const bandeau = root().querySelector("[data-testid=reply-banner]") as HTMLElement;
    expect(bandeau).not.toBeNull();
    // le bandeau est juste au-dessus du champ (pas dedans, pour garder toute la largeur et ne pas toucher le bouton d'envoi)
    expect(bandeau.closest("mat-form-field")).toBeNull();
    expect(bandeau.nextElementSibling?.tagName.toLowerCase()).toBe("mat-form-field");
    expect(bandeau.textContent).toContain("Réponse à");
    expect(bandeau.textContent).toContain("Léa");
    expect(bandeau.textContent).toContain("Ancien");
    (bandeau.querySelector(".reply-in-field-annuler") as HTMLElement).click();
    fixture.detectChanges();
    expect(root().querySelector("[data-testid=reply-banner]")).toBeNull();
  });

  it("commentaire OFFERS : étiquette « Juste ceux qui offrent », couleur de bulle réservée aux membres", async () => {
    (AuthService as any).currentUser = { email: "moi@x.fr" };
    await show({
      ...base,
      canParticipate: true,
      canComment: true,
      userGiven: true,
      comments: [{ id: "o1", text: "On se partage ?", type: "OFFERS", from: { name: "Léa", email: "l@x.fr" }, date: 1700000000000 }]
    });
    await ouvrirCommentaires();
    const item = root().querySelector(".comment_item") as HTMLElement;
    expect(item.querySelector("[data-testid=comment-label]")!.textContent!.trim()).toBe("redeem Juste ceux qui offrent");
    expect(item.dataset["couleur"]).toBe("prive");
    expect(item.querySelector("[data-testid=comment-reply]")).not.toBeNull();
  });

  async function ouvrirCommentaires() {
    (root().querySelector("mat-expansion-panel-header") as HTMLElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }
  /** Ouvre le select « Visible par », lit ses options (dans l'overlay), puis le referme. */
  const choix = async () => {
    (root().querySelector(".comment-audience .mat-mdc-select-trigger") as HTMLElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const options = Array.from(document.querySelectorAll("mat-option")).map(o => libelleSansIcone(o));
    (document.querySelector(".cdk-overlay-backdrop") as HTMLElement | null)?.click();
    fixture.detectChanges();
    await fixture.whenStable();
    return options;
  };
  /** Valeur affichée dans le select (icône et libellé du choix en cours). */
  const valeurAffichee = () => root().querySelector(".comment-audience .mat-mdc-select-value") as HTMLElement;
  /** Texte d'un choix sans le nom de l'icône (mat-icon) qui le précède. */
  const libelleSansIcone = (el: Element) => {
    const copie = el.cloneNode(true) as Element;
    copie.querySelectorAll("mat-icon").forEach(i => i.remove());
    return copie.textContent!.replace(/\s+/g, " ").trim();
  };

  it("sélecteur d'audience d'un bénéficiaire : seulement « membres et bénéficiaires » et « juste les bénéficiaires », par défaut membres et bénéficiaires", async () => {
    await show({ ...base, canComment: true, canParticipate: false, comments: [] });
    await ouvrirCommentaires();
    expect(await choix()).toEqual(["Les membres et les bénéficiaires", "Juste les bénéficiaires"]);
    expect(await choix()).not.toContain("Juste les membres");
    expect(libelleSansIcone(valeurAffichee())).toBe("Les membres et les bénéficiaires");
    // l'icône du choix est aussi dans la valeur affichée
    expect(valeurAffichee().querySelector("mat-icon")!.textContent!.trim()).toBe("groups");
    // une audience « juste les membres » restée en mémoire ne s'applique pas à un bénéficiaire
    fixture.componentInstance.audienceCommentaire = "PARTICIPANTS";
    expect(fixture.componentInstance.audienceChoisie()).toBe("ALL");
  });

  it("sélecteur d'audience d'un membre : les trois choix, par défaut juste les membres", async () => {
    await show({ ...base, canComment: true, canParticipate: true, comments: [] });
    await ouvrirCommentaires();
    expect(await choix()).toEqual(["Juste les membres", "Les membres et les bénéficiaires", "Juste les bénéficiaires"]);
    expect(libelleSansIcone(valeurAffichee())).toBe("Juste les membres");
    expect(valeurAffichee().querySelector("mat-icon")!.textContent!.trim()).toBe("lock");
  });

  it("sélecteur : « Juste ceux qui offrent » seulement pour un membre qui offre cette envie, jamais pour un bénéficiaire", async () => {
    await show({ ...base, canComment: true, canParticipate: true, userGiven: true, comments: [] });
    await ouvrirCommentaires();
    expect(await choix()).toEqual([
      "Juste les membres",
      "Les membres et les bénéficiaires",
      "Juste les bénéficiaires",
      "Juste ceux qui offrent"
    ]);
    // un membre qui n'offre pas ne voit pas l'option
    await show({ ...base, canComment: true, canParticipate: true, userGiven: false, comments: [] });
    await ouvrirCommentaires();
    expect(await choix()).not.toContain("Juste ceux qui offrent");
    // un bénéficiaire non plus, même si userGiven est vrai
    await show({ ...base, canComment: true, canParticipate: false, userGiven: true, comments: [] });
    await ouvrirCommentaires();
    expect(await choix()).not.toContain("Juste ceux qui offrent");
  });

  it("avertissement bien visible quand le commentaire sera aussi vu des bénéficiaires, et icône de visibilité près du champ", async () => {
    await show({ ...base, canComment: true, canParticipate: true, comments: [] });
    await ouvrirCommentaires();
    const cmp = fixture.componentInstance;
    // composant OnPush : on le marque modifié après chaque changement direct de propriété
    const maj = () => {
      fixture.componentRef.injector.get(ChangeDetectorRef).markForCheck();
      fixture.detectChanges();
    };
    const avertissement = () => root().querySelector("[data-testid=avertissement-beneficiaires]") as HTMLElement | null;
    const icone = () => root().querySelector("[data-testid=audience-icone]")!.textContent!.trim();
    // par défaut « juste les membres » : pas d'avertissement, icône cadenas
    expect(avertissement()).toBeNull();
    expect(icone()).toBe("lock");
    const info = () => root().querySelector("[data-testid=info-prive]") as HTMLElement | null;
    expect(info()!.textContent).toContain("visible uniquement des membres de la liste");
    expect(info()!.textContent).toContain("pas des bénéficiaires");
    expect(info()!.querySelector("mat-icon")!.textContent!.trim()).toBe("lock");
    expect(root().querySelector("mat-hint")).toBeNull();
    // membres et bénéficiaires : avertissement + icône groups
    cmp.audienceCommentaire = "ALL";
    maj();
    expect(avertissement()).not.toBeNull();
    expect(avertissement()!.textContent).toContain("les bénéficiaires de la liste verront ce commentaire");
    expect(avertissement()!.getAttribute("role")).toBe("alert");
    expect(avertissement()!.textContent).toContain("les membres et les bénéficiaires");
    expect(info()).toBeNull();
    expect(icone()).toBe("groups");
    // juste les bénéficiaires et juste ceux qui offrent : pas d'avertissement
    cmp.audienceCommentaire = "OWNERS";
    maj();
    expect(avertissement()).toBeNull();
    expect(info()).toBeNull();
    expect(icone()).toBe("person");
    cmp.audienceCommentaire = null;
    cmp.reply({ id: "p0", text: "Idée", type: "OFFERS" } as any);
    maj();
    expect(avertissement()).toBeNull();
    expect(info()!.textContent).toContain("ceux qui offrent");
    cmp.cancelReply();
    maj();
    // une réponse à un commentaire visible des bénéficiaires avertit aussi, avec l'icône du parent
    cmp.audienceCommentaire = null;
    cmp.reply({ id: "p1", text: "Salut", type: "ALL" } as any);
    maj();
    expect(avertissement()).not.toBeNull();
    expect(icone()).toBe("groups");
  });

  it("un bénéficiaire n'a jamais l'avertissement (il est lui-même le bénéficiaire)", async () => {
    await show({ ...base, canComment: true, canParticipate: false, comments: [] });
    await ouvrirCommentaires();
    expect(root().querySelector("[data-testid=avertissement-beneficiaires]")).toBeNull();
    expect(root().querySelector("[data-testid=info-prive]")).toBeNull();
    expect(root().querySelector("[data-testid=audience-icone]")!.textContent!.trim()).toBe("groups");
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

  it("peut masquer l'emoji du titre sur les envies illustrées par une photo", async () => {
    await show({ ...base, label: "Raquette de tennis", pictures: ["http://i/1.png"] });
    fixture.componentRef.setInput("emojiSurPhoto", false);
    fixture.detectChanges();
    expect(root().querySelector("[data-testid=titre-emoji]")).toBeNull();
    root().querySelector("img.border")!.dispatchEvent(new Event("error"));
    fixture.detectChanges();
    expect(root().querySelector("[data-testid=titre-emoji]")!.textContent).toContain("🎾");
    expect(root().querySelector(".emoji-tile")!.textContent).toContain("🎾");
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
