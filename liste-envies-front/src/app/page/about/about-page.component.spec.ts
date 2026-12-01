import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vitest";
import { AboutPageComponent } from "./about-page.component";

// Vérification de rendu et de liens statiques uniquement. Le slider (script tiers smartslider
// embarqué dans le module) n'est PAS testé : son comportement dépend d'un script externe legacy.
describe("AboutPageComponent (page statique : rendu et liens)", () => {
  function render() {
    TestBed.resetTestingModule();
    const f = TestBed.createComponent(AboutPageComponent);
    f.detectChanges();
    return f.nativeElement as HTMLElement;
  }

  it("se rend avec un contenu non vide", () => {
    const root = render();
    expect((root.textContent || "").trim().length).toBeGreaterThan(200);
    expect(root.querySelectorAll("img").length).toBeGreaterThan(0);
  });

  it("liens : appels à l'action vers /connect, retour à l'accueil, aucun lien externe ni javascript:", () => {
    const root = render();
    const hrefs = Array.from(root.querySelectorAll("a[href]")).map(a => a.getAttribute("href")!);
    expect(hrefs.filter(h => h === "/connect").length).toBeGreaterThanOrEqual(1);
    expect(hrefs).toContain("/");
    for (const h of hrefs) {
      expect(h.startsWith("javascript:")).toBe(false);
      expect(h === "#" || h.startsWith("/")).toBe(true);
    }
  });

  it("images : chaque image a une source non vide", () => {
    const root = render();
    for (const img of Array.from(root.querySelectorAll("img"))) {
      expect((img.getAttribute("src") || "").length).toBeGreaterThan(0);
    }
  });
});
