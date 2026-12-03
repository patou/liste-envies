import "../testing/dom-polyfills";
import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe, expect, it, vi } from "vitest";
import { AvatarComponent } from "./avatar/avatar.component";
import { FlipCardComponent } from "./flip-card/flip-card.component";
import { ImgFormComponent } from "./img-form/img-form.component";
import { LinksFormComponent } from "./links-form/links-form.component";
import { RatingComponent } from "./rating/rating.component";

function render<T = any>(cmp: any, inputs: Record<string, any> = {}): any {
  TestBed.resetTestingModule();
  const f = TestBed.createComponent<T>(cmp) as any;
  for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
  f.detectChanges();
  return f;
}
const el = (f: any) => f.nativeElement as HTMLElement;

describe("AvatarComponent", () => {
  it("initiales : prénom+nom, un seul mot, vide", () => {
    expect(render(AvatarComponent, { name: "Jean Dupont" }).componentInstance.initials).toBe("JD");
    expect(render(AvatarComponent, { name: "Jean Pierre Dupont" }).componentInstance.initials).toBe("JD");
    expect(render(AvatarComponent, { name: "patrice" }).componentInstance.initials).toBe("pa");
    expect(render(AvatarComponent, {}).componentInstance.initials).toBe("?");
  });

  it("affiche les initiales sans image, avec taille et forme ronde", () => {
    const f = render(AvatarComponent, { name: "Jean Dupont", size: 60, round: true });
    const box = el(f).querySelector(".avatar") as HTMLElement;
    expect(el(f).querySelector("img")).toBeNull();
    expect(el(f).querySelector(".initials")!.textContent).toBe("JD");
    expect(box.classList.contains("round")).toBe(true);
    expect(box.style.width).toBe("60px");
    expect(box.style.fontSize).toBe("30px");
  });

  it("src prioritaire sur gravatar ; gravatar = md5 de l'email normalisé", () => {
    const f = render(AvatarComponent, { name: "A", src: "https://x.fr/a.png", gravatarId: "a" });
    expect(el(f).querySelector("img")!.getAttribute("src")).toBe("https://x.fr/a.png");
    const g = render(AvatarComponent, { name: "A", gravatarId: "  A ", size: 40 });
    // md5("a") = 0cc175b9c0f1b6a831c399e269772661
    expect(g.componentInstance.imageUrl).toBe(
      "https://www.gravatar.com/avatar/0cc175b9c0f1b6a831c399e269772661?d=identicon&s=40"
    );
    expect(render(AvatarComponent, { gravatarId: "abc" }).componentInstance.imageUrl).toContain(
      "900150983cd24fb0d6963f7d28e17f72"
    );
  });

  it("image en erreur : retombe sur les initiales", () => {
    const f = render(AvatarComponent, { name: "Jean Dupont", src: "https://x.fr/broken.png" });
    el(f).querySelector("img")!.dispatchEvent(new Event("error"));
    f.detectChanges();
    expect(el(f).querySelector("img")).toBeNull();
    expect(el(f).querySelector(".initials")!.textContent).toBe("JD");
  });
});

describe("FlipCardComponent", () => {
  @Component({
    imports: [FlipCardComponent],
    template: `<app-flip-card [flip]="flip()"><div class="flip-front">AVANT</div><div class="flip-back">ARRIERE</div></app-flip-card>`
  })
  class Host {
    flip = signal(false);
  }

  it("projette recto/verso et applique la classe flip selon l'entrée", () => {
    TestBed.resetTestingModule();
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    const root = f.nativeElement as HTMLElement;
    expect(root.querySelector(".front")!.textContent).toContain("AVANT");
    expect(root.querySelector(".back")!.textContent).toContain("ARRIERE");
    expect(root.querySelector(".card-container")!.classList.contains("flip")).toBe(false);
    f.componentInstance.flip.set(true);
    f.detectChanges();
    expect(root.querySelector(".card-container")!.classList.contains("flip")).toBe(true);
  });
});

describe("RatingComponent", () => {
  it("mode édition : 5 boutons, clic = valeur émise ; croix = valeur effacée", () => {
    const f = render<RatingComponent>(RatingComponent, { value: 2 });
    const spy = vi.fn();
    f.componentInstance.valueModel.subscribe(spy);
    const buttons = el(f).querySelectorAll("button");
    expect(buttons.length).toBe(5);
    (buttons[3] as HTMLElement).click();
    expect(spy).toHaveBeenCalledWith(4);
    expect(f.componentInstance.value).toBe(4);
    (el(f).querySelector("mat-icon.light") as HTMLElement).click();
    expect(spy).toHaveBeenLastCalledWith(undefined);
    expect(f.componentInstance.empty).toBe(true);
  });

  it("lecture seule : un seul pictogramme, pas de bouton, clic sans effet", () => {
    const f = render<RatingComponent>(RatingComponent, { value: 5, readonly: true });
    expect(el(f).querySelectorAll("button").length).toBe(0);
    expect(el(f).querySelector("mat-icon")!.getAttribute("fonticon")).toBe("fa-heart");
    const spy = vi.fn();
    f.componentInstance.valueModel.subscribe(spy);
    f.componentInstance.selectStar(1);
    expect(spy).not.toHaveBeenCalled();
    expect(f.componentInstance.value).toBe(5);
  });

  it("pictogramme selon la note 1 à 5", () => {
    const icons = ["fa-laugh", "fa-toolbox", "fa-lightbulb", "fa-thumbs-up", "fa-heart"];
    icons.forEach((icon, i) => {
      const f = render<RatingComponent>(RatingComponent, { value: i + 1, readonly: true });
      expect(el(f).querySelector("mat-icon")!.getAttribute("fonticon")).toBe(icon);
    });
  });

  it("états du champ : placeholder, required, disabled, describedBy, destruction", () => {
    const f = render<RatingComponent>(RatingComponent, {});
    const c = f.componentInstance;
    let changes = 0;
    c.stateChanges.subscribe(() => changes++);
    c.placeholder = "p";
    c.required = true as any;
    c.disabled = true as any;
    c.readonly = true as any;
    expect(changes).toBe(4);
    expect(c.shouldLabelFloat).toBe(true);
    c.setDescribedByIds(["a", "b"]);
    expect(c.describedBy).toBe("a b");
    expect(c.required && c.disabled && c.readonly).toBe(true);
    f.destroy();
  });
});

describe("LinksFormComponent", () => {
  it("copie les liens initiaux sans modifier l'entrée", () => {
    const urls = [{ name: "a", url: "http://a.fr" }];
    const f = render<LinksFormComponent>(LinksFormComponent, { urls });
    f.componentInstance.addLink("http://b.fr", "b");
    expect(urls.length).toBe(1);
    expect(f.componentInstance.newUrls().length).toBe(2);
  });

  it("ajout : émet la liste, vide les champs ; url vide ignorée", () => {
    const f = render<LinksFormComponent>(LinksFormComponent, {});
    const spy = vi.fn();
    f.componentInstance.onChange.subscribe(spy);
    f.componentInstance.addLink("", "x");
    expect(spy).not.toHaveBeenCalled();
    f.componentInstance.addUrlName.set("n");
    f.componentInstance.addUrlValue.set("http://b.fr");
    f.componentInstance.addLink("http://b.fr", "n");
    expect(spy).toHaveBeenCalledWith([{ name: "n", url: "http://b.fr" }]);
    expect(f.componentInstance.addUrlName()).toBe("");
    expect(f.componentInstance.addUrlValue()).toBe("");
  });

  it("nom déduit de l'hôte (sans www), sans écraser un nom saisi", () => {
    const f = render<LinksFormComponent>(LinksFormComponent, {});
    const c = f.componentInstance;
    c.onChangeUrl("https://www.amazon.fr/dp/1");
    expect(c.addUrlName()).toBe("amazon.fr");
    c.onChangeUrl("https://autre.com/x");
    expect(c.addUrlName()).toBe("amazon.fr");
    c.addUrlName.set("");
    c.onChangeUrl("pas une url");
    expect(c.addUrlName()).toBe("");
  });

  it("suppression d'un lien : émet la liste restante", () => {
    const f = render<LinksFormComponent>(LinksFormComponent, {
      urls: [{ name: "a", url: "http://a.fr" }, { name: "b", url: "http://b.fr" }]
    });
    const spy = vi.fn();
    f.componentInstance.onChange.subscribe(spy);
    f.componentInstance.removeLink(0);
    expect(spy).toHaveBeenCalledWith([{ name: "b", url: "http://b.fr" }]);
  });

  it("rendu : un clic sur + ajoute le lien saisi et l'affiche en puce", async () => {
    const f = render<LinksFormComponent>(LinksFormComponent, {});
    const inputs = el(f).querySelectorAll("input");
    (inputs[0] as HTMLInputElement).value = "https://www.exemple.fr/p";
    inputs[0].dispatchEvent(new Event("input"));
    inputs[0].dispatchEvent(new Event("change"));
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    expect(el(f).textContent).toContain("Cliquez sur l'icone");
    (el(f).querySelector("button.add-btn") as HTMLElement).click();
    f.detectChanges();
    const a = el(f).querySelector("mat-chip-option a") as HTMLAnchorElement;
    expect(a.getAttribute("href")).toBe("https://www.exemple.fr/p");
    expect(a.textContent!.trim()).toBe("exemple.fr");
  });
});

describe("ImgFormComponent", () => {
  it("ajout par URL : émet, vide le champ ; vide ignoré ; suppression", () => {
    const imgs = ["http://i/1.png"];
    const f = render<ImgFormComponent>(ImgFormComponent, { imgs });
    const c = f.componentInstance;
    const spy = vi.fn();
    c.onChange.subscribe(spy);
    c.addImg("");
    expect(spy).not.toHaveBeenCalled();
    c.addImage.set("http://i/2.png");
    c.addImg("http://i/2.png");
    expect(spy).toHaveBeenLastCalledWith(["http://i/1.png", "http://i/2.png"]);
    expect(c.addImage()).toBe("");
    expect(imgs.length).toBe(1);
    c.removeImg(0);
    expect(spy).toHaveBeenLastCalledWith(["http://i/2.png"]);
  });

  it("ajout sans liste initiale", () => {
    const f = render<ImgFormComponent>(ImgFormComponent, {});
    f.componentInstance.newImages.set(undefined as any);
    f.componentInstance.addImg("http://i/x.png");
    expect(f.componentInstance.newImages()).toEqual(["http://i/x.png"]);
  });

  it("fichier envoyé (FilePond) : encodé en data URL puis retiré de la zone d'envoi", () => {
    const f = render<ImgFormComponent>(ImgFormComponent, {});
    const c = f.componentInstance;
    const pond = typeof c.myPond === "function" ? c.myPond() : c.myPond;
    expect(pond).toBeTruthy();
    vi.spyOn(pond, "removeFile").mockImplementation(() => {});
    const spy = vi.fn();
    c.onChange.subscribe(spy);
    c.pondHandleAddFile({ file: { id: "f1", getFileEncodeDataURL: () => "data:image/jpeg;base64,AAA" } });
    expect(spy).toHaveBeenCalledWith(["data:image/jpeg;base64,AAA"]);
    expect(pond.removeFile).toHaveBeenCalledWith("f1");
  });
});
