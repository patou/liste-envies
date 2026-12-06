import { TestBed } from "@angular/core/testing";
import { MatDialog } from "@angular/material/dialog";
import { ActivatedRouteSnapshot, Router } from "@angular/router";
import { of } from "rxjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WishQuery } from "../state/wishes/wish.query";
import { WishService } from "../state/wishes/wish.service";
import { WishesListService } from "../state/wishes/wishes-list.service";
import { ColorManagementService } from "./color-management.service";
import { LoginPopUpService } from "./login-pop-up.service";
import { WishListGuard } from "./wishListResolve";
import { WishListItemsResolver } from "./wishListItemsResolve";
import { WishListItemsArchivedResolver } from "./wishListItemsArchivedResolve";
import { WishListItemsReceivedResolver } from "./wishListItemsReceivedResolve";

const route = (listId: string) => ({ params: { listId } }) as unknown as ActivatedRouteSnapshot;

describe("Resolvers des envies", () => {
  const wishService = { get: vi.fn(), getArchived: vi.fn(), getReceived: vi.fn() };

  beforeEach(() => {
    Object.values(wishService).forEach(f => f.mockReset());
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        WishListItemsResolver,
        WishListItemsArchivedResolver,
        WishListItemsReceivedResolver,
        { provide: WishService, useValue: wishService },
        { provide: Router, useValue: {} }
      ]
    });
  });

  const make = (cls: any) => TestBed.runInInjectionContext(() => new cls());

  it("à offrir : charge les envies de la liste", () => {
    expect(make(WishListItemsResolver).resolve(route("noel"), null as any)).toBe(true);
    expect(wishService.get).toHaveBeenCalledWith("noel");
  });

  it("archivées : charge les archives de la liste", () => {
    expect(make(WishListItemsArchivedResolver).resolve(route("noel"), null as any)).toBe(true);
    expect(wishService.getArchived).toHaveBeenCalledWith("noel");
  });

  it("reçues : charge les envies reçues", () => {
    expect(make(WishListItemsReceivedResolver).resolve(route("x"), null as any)).toBe(true);
    expect(wishService.getReceived).toHaveBeenCalled();
  });
});

describe("WishListGuard", () => {
  const lists = {
    setActiveOrLoad: vi.fn().mockReturnValue(of(true)),
    removeActive: vi.fn().mockReturnValue(true)
  };
  const guard = (() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: {} },
        { provide: WishService, useValue: {} },
        { provide: WishQuery, useValue: {} },
        { provide: WishesListService, useValue: lists }
      ]
    });
    return TestBed.runInInjectionContext(() => new WishListGuard());
  })();

  it("canActivate délègue le chargement avec l'identifiant de la liste", async () => {
    const r: any = guard.canActivate(route("noel"), null as any);
    r.subscribe((v: boolean) => expect(v).toBe(true));
    expect(lists.setActiveOrLoad).toHaveBeenCalledWith("noel");
  });

  it("canDeactivate désactive la liste active", () => {
    expect(guard.canDeactivate(null as any, null as any, null as any)).toBe(true);
    expect(lists.removeActive).toHaveBeenCalled();
  });
});

describe("LoginPopUpService", () => {
  it("ouvre la boîte de connexion avec le message et renvoie sa fermeture", () => {
    const closed = of({ email: "a@b.fr" });
    const dialog = { open: vi.fn().mockReturnValue({ afterClosed: () => closed }) };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: MatDialog, useValue: dialog }] });
    const svc = TestBed.inject(LoginPopUpService);
    const result = svc.openLoginPopUp("Connecte-toi");
    expect(result).toBe(closed);
    const [, config] = dialog.open.mock.calls[0];
    expect(config.data).toEqual({ message: "Connecte-toi" });
    expect(config.width).toBe("80%");
  });
});

describe("ColorManagementService (thème)", () => {
  beforeEach(async () => {
    (globalThis as any).tinycolor = (await import("tinycolor2")).default;
    document.documentElement.removeAttribute("style");
    TestBed.resetTestingModule();
  });

  it("applique la palette par défaut dès la création", () => {
    TestBed.inject(ColorManagementService);
    const style = document.documentElement.style;
    expect(style.getPropertyValue("--theme-primary-500").toLowerCase()).toBe("#0288d1");
    expect(style.getPropertyValue("--theme-accent-500").toLowerCase()).toBe("#03a9f4");
  });

  it("génère les 14 déclinaisons par couleur avec contraste", () => {
    const svc = TestBed.inject(ColorManagementService);
    svc.setColors("#ff0000", "#00ff00");
    const style = document.documentElement.style;
    for (const n of ["50", "100", "500", "900", "A100", "A700"]) {
      expect(style.getPropertyValue(`--theme-primary-${n}`)).toMatch(/^#/);
      expect(["white", "rgba(black, 0.87)"]).toContain(
        style.getPropertyValue(`--theme-primary-contrast-${n}`)
      );
    }
    expect(style.getPropertyValue("--theme-primary-500").toLowerCase()).toBe("#ff0000");
    expect(style.getPropertyValue("--theme-primary-50")).not.toBe(
      style.getPropertyValue("--theme-primary-900")
    );
  });

  it("une couleur claire a un contraste foncé, une couleur sombre un contraste blanc", () => {
    const svc = TestBed.inject(ColorManagementService);
    svc.setColors("#ffffff", "#000000");
    const style = document.documentElement.style;
    expect(style.getPropertyValue("--theme-primary-contrast-500")).toBe("rgba(black, 0.87)");
    expect(style.getPropertyValue("--theme-accent-contrast-500")).toBe("white");
  });

  describe("couleurs des bulles de commentaires (calculées depuis la couleur de la liste)", () => {
    const listes = ["#0288d1", "#f0d98a", "#b7e4d4", "#ffffff", "#1a237e", "#3e1f47", "#b71c1c", "#000000"];
    const v = (n: string) => document.documentElement.style.getPropertyValue(n);
    const lisibilite = (a: string, b: string) => (globalThis as any).tinycolor.readability(a, b);

    it("deux familles de couleurs différentes : visible (couleur de la liste) et privé (complémentaire)", () => {
      const svc = TestBed.inject(ColorManagementService);
      svc.setColors("#0288d1", "#03a9f4");
      expect(v("--comment-visible-mine-bg")).toMatch(/^#/);
      expect(v("--comment-prive-mine-bg")).toMatch(/^#/);
      expect(v("--comment-visible-bg")).not.toBe(v("--comment-prive-bg"));
      expect(v("--comment-visible-mine-bg")).not.toBe(v("--comment-prive-mine-bg"));
    });

    it("la famille « visible » part de la couleur de la liste et change avec elle", () => {
      const svc = TestBed.inject(ColorManagementService);
      svc.setColors("#0288d1", "#03a9f4");
      const bleu = v("--comment-visible-bg");
      svc.setColors("#b71c1c", "#ff8a80");
      expect(v("--comment-visible-bg")).not.toBe(bleu);
    });

    for (const couleur of ["#2b1a14", "#1b1b1b", "#0d1b2a"]) {
      it(`mes bulles restent colorées (jamais noires) pour une liste très sombre ${couleur}`, () => {
        const svc = TestBed.inject(ColorManagementService);
        svc.setColors(couleur, "#03a9f4");
        for (const famille of ["visible", "prive"]) {
          const hex = v(`--comment-${famille}-mine-bg`);
          const luminosite = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).reduce((a, b) => a + b, 0) / 3;
          expect(luminosite, `${famille} ${hex}`).toBeGreaterThan(45);
        }
      });
    }

    for (const couleur of listes) {
      it(`texte lisible (contraste WCAG AA 4,5) sur toutes les bulles et étiquettes, liste ${couleur}`, () => {
        const svc = TestBed.inject(ColorManagementService);
        svc.setColors(couleur, "#03a9f4");
        for (const famille of ["visible", "prive"]) {
          for (const [fond, texte] of [
            ["bg", "fg"],
            ["mine-bg", "mine-fg"],
            ["label-bg", "label-fg"],
            ["mine-label-bg", "mine-label-fg"]
          ]) {
            const bg = v(`--comment-${famille}-${fond}`);
            const fg = v(`--comment-${famille}-${texte}`);
            expect(lisibilite(bg, fg), `${famille} ${fond} ${bg}/${fg}`).toBeGreaterThanOrEqual(4.5);
          }
        }
      });
    }
  });
});
