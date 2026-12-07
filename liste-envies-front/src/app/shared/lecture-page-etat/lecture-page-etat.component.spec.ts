import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vitest";
import { LecturePageEtatComponent } from "./lecture-page-etat.component";

describe("LecturePageEtatComponent", () => {
  const rendre = (etat: any, message: string | null = null) => {
    const f = TestBed.createComponent(LecturePageEtatComponent);
    f.componentRef.setInput("etat", etat);
    f.componentRef.setInput("message", message);
    f.detectChanges();
    return f.nativeElement as HTMLElement;
  };

  it("chargement : texte, barre de progression, rôle status", () => {
    const el = rendre("chargement");
    expect(el.textContent).toContain("Lecture de la page");
    expect(el.querySelector("mat-progress-bar")).toBeTruthy();
    expect(el.querySelector('[role="status"]')).toBeTruthy();
  });

  it("erreur : message précis, rôle alert, pas de barre", () => {
    const el = rendre("erreur", "decathlon.fr a refusé la lecture (HTTP 403).");
    expect(el.textContent).toContain("decathlon.fr a refusé la lecture (HTTP 403).");
    expect(el.querySelector('[role="alert"]')).toBeTruthy();
    expect(el.querySelector("mat-progress-bar")).toBeNull();
  });

  it("information : message affiché ; sans état, rien", () => {
    expect(rendre("info", "Peu d'informations").textContent).toContain("Peu d'informations");
    expect(rendre(null).textContent!.trim()).toBe("");
  });
});
