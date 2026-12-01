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
});
