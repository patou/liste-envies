import { of, throwError } from "rxjs";
import "../../testing/dom-polyfills";
import { TestBed } from "@angular/core/testing";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WishEditComponent } from "./wish-edit.component";
import { WishListApiService } from "../../service/wish-list-api.service";

describe("WishEditComponent (ajout et édition d'une envie, rendu et interactions)", () => {
  const dialogRef = { close: vi.fn() };
  const api = { apercuLien: vi.fn() };

  async function render(data: any) {
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [WishEditComponent, NoopAnimationsModule],
      providers: [
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: WishListApiService, useValue: api }
      ]
    });
    const fixture = TestBed.createComponent(WishEditComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  const buttons = (f: any): HTMLButtonElement[] => Array.from(f.nativeElement.querySelectorAll("button"));
  const byText = (f: any, t: string) => buttons(f).find(b => b.textContent!.includes(t))!;

  it("ajout : formulaire vide avec valeurs par défaut", async () => {
    const f = await render(null);
    expect(f.componentInstance.isAddWhish).toBe(true);
    expect(f.componentInstance.wishItem).toMatchObject({ label: "", price: "", rating: 0, pictures: [], urls: [] });
    expect((f.nativeElement.querySelector('input[name="titre"]') as HTMLInputElement).value).toBe("");
  });

  it("édition : champs préremplis avec l'envie reçue", async () => {
    const f = await render({ id: 4, label: "Vélo", price: "120", pictures: ["a.png"] });
    expect(f.componentInstance.isAddWhish).toBe(false);
    expect((f.nativeElement.querySelector('input[name="titre"]') as HTMLInputElement).value).toBe("Vélo");
    expect((f.nativeElement.querySelector('input[name="price"]') as HTMLInputElement).value).toBe("120");
  });

  it("saisie du titre puis « enregistrer » : la boîte se ferme avec l'envie modifiée", async () => {
    const f = await render({ id: 4, label: "Vélo" });
    const input = f.nativeElement.querySelector('input[name="titre"]') as HTMLInputElement;
    input.value = "Vélo électrique";
    input.dispatchEvent(new Event("input"));
    f.detectChanges();
    const save = byText(f, "Modifier");
    save.click();
    expect(dialogRef.close).toHaveBeenCalledTimes(1);
    expect(dialogRef.close.mock.calls[0][0]).toMatchObject({ id: 4, label: "Vélo électrique" });
  });

  it("« Annuler » ferme la boîte sans résultat", async () => {
    const f = await render({ id: 4, label: "Vélo" });
    byText(f, "Annuler").click();
    expect(dialogRef.close).toHaveBeenCalledWith(null);
  });

  it("l'envie reçue n'est pas modifiée en place tant qu'on n'enregistre pas", async () => {
    const data = { id: 4, label: "Vélo" };
    const f = await render(data);
    f.componentInstance.wishItem.label = "Autre";
    expect(data.label).toBe("Vélo");
  });

  it("images et liens modifiés sont repris dans l'envie enregistrée", async () => {
    const f = await render(null);
    f.componentInstance.updatesPictures(["x.png"]);
    f.componentInstance.updatesLinks([{ url: "https://x.fr", name: "x" }]);
    f.componentInstance.updateEditWish();
    expect(dialogRef.close.mock.calls[0][0]).toMatchObject({
      pictures: ["x.png"],
      urls: [{ url: "https://x.fr", name: "x" }]
    });
  });
  it("emoji : le premier emoji est sélectionné d'office (sans libellé), un autre choix est renvoyé avec l'envie, et « Automatique » le retire", async () => {
    const f = await render({ id: 4, label: "Chien de traîneau" });
    const choix = () => Array.from(f.nativeElement.querySelectorAll(".emoji-picker-list button.emoji-choice")) as HTMLButtonElement[];
    expect(choix()[0].textContent).not.toContain("Automatique");
    expect(choix()[0].textContent!.trim()).toBe("🐶");
    expect(choix()[0].getAttribute("aria-pressed")).toBe("true");
    expect(choix()[0].classList.contains("selected")).toBe(true);
    // le bouton ouvre le sélecteur complet ; le choix revient dans l'envie
    const ouvrir = vi.spyOn((f.componentInstance as any).dialog, "open").mockReturnValue({ afterClosed: () => of("🎵") } as any);
    (f.nativeElement.querySelector("button.emoji-plus") as HTMLButtonElement).click();
    f.detectChanges();
    expect(ouvrir).toHaveBeenCalled();
    expect(f.componentInstance.wishItem.emoji).toBe("🎵");
    byText(f, "Modifier").click();
    expect(dialogRef.close.mock.calls[0][0]).toMatchObject({ id: 4, emoji: "🎵" });
    choix()[0].click();
    expect(f.componentInstance.wishItem.emoji).toBeNull();
  });

  it("emoji : un choix dans le sélecteur complet apparaît aussitôt dans la liste, en état sélectionné", async () => {
    const f = await render({ id: 4, label: "Chien de traîneau" });
    const choix = () => Array.from(f.nativeElement.querySelectorAll(".emoji-picker-list button.emoji-choice")) as HTMLButtonElement[];
    expect(choix().some(b => b.textContent!.includes("🎵"))).toBe(false);
    vi.spyOn((f.componentInstance as any).dialog, "open").mockReturnValue({ afterClosed: () => of("🎵") } as any);
    (f.nativeElement.querySelector("button.emoji-plus") as HTMLButtonElement).click();
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    const bouton = choix().find(b => b.textContent!.includes("🎵"))!;
    expect(bouton).toBeDefined();
    expect(bouton.classList.contains("selected")).toBe(true);
    expect(bouton.getAttribute("aria-pressed")).toBe("true");
    expect(choix()[0].getAttribute("aria-pressed")).toBe("false");
  });

  it("emoji : les suggestions suivent le titre saisi, le premier reste le choix automatique", async () => {
    vi.useFakeTimers();
    try {
      const f = await render(null);
      f.componentInstance.wishItem.label = "Raquette de tennis";
      f.componentInstance.majSuggestions();
      expect(f.componentInstance.suggestions()[0]).toBe("🎾");
      f.componentInstance.wishItem.label = "Guitare électrique";
      f.componentInstance.majSuggestions();
      expect(f.componentInstance.suggestions()[0]).toBe("🎸");
      await vi.advanceTimersByTimeAsync(400);
      expect(f.componentInstance.suggestions()[0]).toBe("🎸");
      expect(new Set(f.componentInstance.suggestions()).size).toBe(f.componentInstance.suggestions().length);
      expect(f.componentInstance.suggestions().length).toBeLessThanOrEqual(10);
    } finally {
      vi.useRealTimers();
    }
  });

  it("emoji : des emojis génériques (🎁 🎉 ⭐ ❤️) suivent les suggestions, sans doublon", async () => {
    const f = await render({ id: 6, label: "Raquette de tennis" });
    const liste = f.componentInstance.listeAffichee();
    expect(liste[0]).toBe("🎾");
    expect(liste.slice(-4)).toEqual(["🎁", "🎉", "⭐", "❤️"]);
    expect(new Set(liste).size).toBe(liste.length);
    const sans = await render({ id: 7, label: "Zzzz qqqq" });
    expect(sans.componentInstance.listeAffichee()).toEqual(["🎁", "🎉", "⭐", "❤️"]);
  });

  it("emoji : le choix manuel absent des suggestions reste affiché et sélectionné", async () => {
    const f = await render({ id: 5, label: "Vélo", emoji: "🔥" });
    expect(f.componentInstance.listeAffichee()).toContain("🔥");
  });

  it("emoji : une envie existante sans emoji reste sans emoji (rien n'est imposé)", async () => {
    const f = await render({ id: 9, label: "Livre" });
    expect(f.componentInstance.wishItem.emoji).toBeUndefined();
  });

  describe("ajout depuis un lien produit", () => {
    const saisirLien = async (f: any, url: string) => {
      const input = f.nativeElement.querySelector('input[name="lien-produit"]') as HTMLInputElement;
      input.value = url;
      input.dispatchEvent(new Event("input"));
      f.detectChanges();
      byText(f, "Remplir").click();
      await f.whenStable();
      f.detectChanges();
    };

    it("préremplit titre, prix, image (lien direct) et lien", async () => {
      api.apercuLien.mockReturnValue(of({ url: "https://www.amazon.fr/dp/X", title: "Casque Sony", price: "229.77", currency: "EUR", image: "https://m.media-amazon.com/i.jpg", siteName: "Amazon", description: "Super" }));
      const f = await render(null);
      await saisirLien(f, "https://www.amazon.fr/dp/X");
      expect(api.apercuLien).toHaveBeenCalledWith("https://www.amazon.fr/dp/X");
      expect(f.componentInstance.wishItem).toMatchObject({
        label: "Casque Sony",
        price: "229.77 €",
        description: "Super",
        pictures: ["https://m.media-amazon.com/i.jpg"],
        urls: [{ url: "https://www.amazon.fr/dp/X", name: "Amazon" }]
      });
    });

    it("affiche l'image et le lien dans le formulaire dès le remplissage, sans doublon", async () => {
      api.apercuLien.mockReturnValue(of({ url: "https://www.mathon.fr/p", title: "Set", image: "https://img.example.com/a.jpg", siteName: "Mathon" }));
      const f = await render(null);
      await saisirLien(f, "https://www.mathon.fr/p");
      f.detectChanges();
      await f.whenStable();
      f.detectChanges();
      const img = f.nativeElement.querySelector("app-img-form");
      const liens = f.nativeElement.querySelector("app-links-form");
      expect(img.innerHTML).toContain("https://img.example.com/a.jpg");
      expect(liens.textContent).toContain("Mathon");
      expect(f.componentInstance.wishItem.pictures).toEqual(["https://img.example.com/a.jpg"]);
      expect(f.componentInstance.wishItem.urls).toHaveLength(1);
    });

    it("raccourcit un titre trop long à 30 caractères", async () => {
      api.apercuLien.mockReturnValue(of({ title: "A".repeat(80) }));
      const f = await render(null);
      await saisirLien(f, "https://a.example.com/p");
      expect(f.componentInstance.wishItem.label!.length).toBeLessThanOrEqual(30);
    });

    it("n'écrase pas ce qui est déjà saisi", async () => {
      api.apercuLien.mockReturnValue(of({ title: "Autre", price: "10", image: "https://x/i.jpg" }));
      const f = await render(null);
      f.componentInstance.wishItem.label = "Mon titre";
      f.componentInstance.wishItem.pictures = ["a.png"];
      await saisirLien(f, "https://a.example.com/p");
      expect(f.componentInstance.wishItem).toMatchObject({ label: "Mon titre", pictures: ["a.png"], price: "10" });
    });

    it("en cas d'erreur : message, le lien est quand même ajouté", async () => {
      api.apercuLien.mockReturnValue(throwError(() => new Error("422")));
      const f = await render(null);
      await saisirLien(f, "https://a.example.com/p");
      expect(f.componentInstance.messageLien()).toContain("Impossible de lire");
      expect(f.componentInstance.wishItem.urls).toEqual([{ url: "https://a.example.com/p", name: "https://a.example.com/p" }]);
    });

    it("en cas de blocage : affiche le message précis du serveur", async () => {
      api.apercuLien.mockReturnValue(
        throwError(() => ({ error: { message: "decathlon.fr a refusé la lecture (HTTP 403), protection Cloudflare." } }))
      );
      const f = await render(null);
      await saisirLien(f, "https://a.example.com/p");
      expect(f.componentInstance.messageLien()).toContain("decathlon.fr a refusé la lecture (HTTP 403)");
      expect(f.componentInstance.messageLien()).toContain("complète le reste à la main");
    });

    it("lecture automatique à la sortie du champ, sans cliquer, et pas relue pour le même lien", async () => {
      api.apercuLien.mockReset();
      api.apercuLien.mockReturnValue(throwError(() => new Error("422")));
      const f = await render(null);
      const input = f.nativeElement.querySelector('input[name="lien-produit"]') as HTMLInputElement;
      input.value = "https://a.example.com/p";
      input.dispatchEvent(new Event("input"));
      input.dispatchEvent(new Event("change"));
      await f.whenStable();
      f.detectChanges();
      expect(api.apercuLien).toHaveBeenCalledTimes(1);
      // même lien (champ conservé après l'erreur) : ni sortie du champ ni collage ne relancent la lecture
      input.dispatchEvent(new Event("change"));
      f.componentInstance.lienColle();
      await new Promise(r => setTimeout(r));
      expect(api.apercuLien).toHaveBeenCalledTimes(1);
      // le bouton reste utilisable
      byText(f, "Remplir").click();
      expect(api.apercuLien).toHaveBeenCalledTimes(2);
    });

    it("lecture automatique au collage ; un texte qui n'est pas une adresse n'est pas lu", async () => {
      api.apercuLien.mockReset();
      api.apercuLien.mockReturnValue(of({ title: "Vélo" }));
      const f = await render(null);
      const input = f.nativeElement.querySelector('input[name="lien-produit"]') as HTMLInputElement;
      input.value = "vélo";
      input.dispatchEvent(new Event("input"));
      input.dispatchEvent(new Event("change"));
      expect(api.apercuLien).not.toHaveBeenCalled();
      input.value = "https://b.example.com/p";
      input.dispatchEvent(new Event("input"));
      input.dispatchEvent(new Event("paste"));
      await new Promise(r => setTimeout(r));
      await f.whenStable();
      expect(api.apercuLien).toHaveBeenCalledWith("https://b.example.com/p");
      expect(f.componentInstance.wishItem.label).toBe("Vélo");
    });

    it("chargement et erreur : même composant et mêmes textes dans l'encart et dans la section Liens", async () => {
      api.apercuLien.mockReset();
      api.apercuLien.mockReturnValue(throwError(() => ({ error: { message: "Site illisible." } })));
      const f = await render(null);
      f.componentInstance.lectureLienEnCours.set(true);
      f.detectChanges();
      const etats = f.nativeElement.querySelectorAll("app-lecture-page-etat");
      expect(etats).toHaveLength(2);
      etats.forEach((e: Element) => expect(e.textContent).toContain("Lecture de la page"));
      f.componentInstance.lectureLienEnCours.set(false);
      await saisirLien(f, "https://a.example.com/p");
      const erreurs = Array.from(f.nativeElement.querySelectorAll("app-lecture-page-etat")).map((e: any) => e.textContent.trim());
      expect(erreurs[0]).toContain("Site illisible. Le lien est ajouté");
      expect(erreurs[1]).toBe(erreurs[0]);
    });

    it("devise sans prix : pas de « undefined € », titre nettoyé des espaces", async () => {
      api.apercuLien.mockReturnValue(of({ title: "  Casque  ", currency: "EUR" }));
      const f = await render(null);
      await saisirLien(f, "https://a.example.com/p");
      expect(f.componentInstance.wishItem.label).toBe("Casque");
      expect(f.componentInstance.wishItem.price).toBe("");
    });

    it("encart « Gagner du temps » à l'ajout : bouton « Remplir la fiche », séparateur, pas d'Annuler", async () => {
      const f = await render(null);
      const txt = f.nativeElement.textContent;
      expect(txt).toContain("Gagner du temps : remplir depuis un lien");
      expect(txt).toContain("ou remplis la fiche à la main");
      expect(byText(f, "Remplir la fiche")).toBeTruthy();
      expect(f.nativeElement.querySelector(".lien-produit")!.textContent).not.toContain("Annuler");
    });

    it("pas d'encart ni de séparateur en édition", async () => {
      const f = await render({ id: 4, label: "Vélo" });
      expect(f.nativeElement.querySelector(".lien-produit")).toBeNull();
      expect(f.nativeElement.textContent).not.toContain("ou remplis la fiche à la main");
    });

    it("pas de champ lien en édition", async () => {
      const f = await render({ id: 4, label: "Vélo" });
      expect(f.nativeElement.querySelector('input[name="lien-produit"]')).toBeNull();
    });
  });
});
