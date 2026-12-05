import "../../testing/dom-polyfills";
import { TestBed } from "@angular/core/testing";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WishEditComponent } from "./wish-edit.component";

describe("WishEditComponent (ajout et édition d'une envie, rendu et interactions)", () => {
  const dialogRef = { close: vi.fn() };

  async function render(data: any) {
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [WishEditComponent, NoopAnimationsModule],
      providers: [
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: data }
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
  it("emoji : « Automatique » par défaut, le choix manuel est renvoyé avec l'envie, et « Automatique » le retire", async () => {
    const f = await render({ id: 4, label: "Vélo" });
    const choix = () => Array.from(f.nativeElement.querySelectorAll("button.emoji-choice")) as HTMLButtonElement[];
    expect(choix()[0].textContent).toContain("Automatique");
    expect(choix()[0].classList.contains("selected")).toBe(true);
    const chien = choix().find(b => b.textContent!.includes("🐶"))!;
    chien.click();
    f.detectChanges();
    expect(f.componentInstance.wishItem.emoji).toBe("🐶");
    expect(chien.classList.contains("selected")).toBe(true);
    byText(f, "Modifier").click();
    expect(dialogRef.close.mock.calls[0][0]).toMatchObject({ id: 4, emoji: "🐶" });
    choix()[0].click();
    expect(f.componentInstance.wishItem.emoji).toBeNull();
  });

  it("emoji : une envie existante sans emoji reste sans emoji (rien n'est imposé)", async () => {
    const f = await render({ id: 9, label: "Livre" });
    expect(f.componentInstance.wishItem.emoji).toBeUndefined();
  });
});
