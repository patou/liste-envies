import { TestBed } from "@angular/core/testing";
import { DateAdapter } from "@angular/material/core";
import { MAT_SNACK_BAR_DEFAULT_OPTIONS } from "@angular/material/snack-bar";
import { Router } from "@angular/router";
import { QUILL_CONFIG_TOKEN } from "ngx-quill";
import { describe, expect, it } from "vitest";
import { uiProviders } from "./app.config";
import { routes } from "./app.routes";
import { LatinizePipe } from "./shared/pipes/latinize.pipe";

// Non-régression du passage complet en standalone : les fournisseurs que portaient
// AppRoutingModule, SharedModule et MaterialModule sont bien fournis, et plus aucune
// route ne charge un NgModule.
describe("app.config et app.routes (sans NgModule)", () => {
  const flatten = (list: any[]): any[] =>
    list.flatMap(r => [r, ...flatten(r.children ?? [])]);

  it("aucune route n'utilise loadChildren, toutes les routes chargées à la demande donnent un composant", async () => {
    const all = flatten(routes as any[]);
    expect(all.some(r => r.loadChildren)).toBe(false);
    const lazy = all.filter(r => r.loadComponent);
    expect(lazy.length).toBeGreaterThanOrEqual(8);
    for (const r of lazy) {
      expect(typeof (await r.loadComponent())).toBe("function");
    }
    const names = lazy.map(r => r.path);
    expect(names).toContain("about");
    expect(names).toContain("notExist");
  });

  it("fournisseurs : routeur, adaptateur de dates Moment, config Quill, options des notifications, pipe Latinize", () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: uiProviders });
    expect(TestBed.inject(Router).config.map(r => r.path)).toEqual(routes.map(r => r.path));
    expect(TestBed.inject(DateAdapter).constructor.name).toBe("MomentDateAdapter");
    expect(TestBed.inject(QUILL_CONFIG_TOKEN)).toBeTruthy();
    expect(TestBed.inject(MAT_SNACK_BAR_DEFAULT_OPTIONS)).toEqual({ duration: 2500, horizontalPosition: "right" });
    expect(TestBed.inject(LatinizePipe).transform("Été")).toBe("Ete");
  });
});
