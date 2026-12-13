import "../../testing/dom-polyfills";
import { TestBed } from "@angular/core/testing";
import { MatDialog } from "@angular/material/dialog";
import { MatSnackBar } from "@angular/material/snack-bar";
import { ActivatedRoute, Router, convertToParamMap } from "@angular/router";
import { BehaviorSubject, of, throwError } from "rxjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthService } from "../../service/auth.service";
import { ColorManagementService } from "../../service/color-management.service";
import { WishListApiService } from "../../service/wish-list-api.service";
import { DemoQuery } from "../../state/wishes/demo/demo.query";
import { DemoService } from "../../state/wishes/demo/demo.service";
import { WishQuery } from "../../state/wishes/wish.query";
import { WishService } from "../../state/wishes/wish.service";
import { WishStore } from "../../state/wishes/wish.store";
import { WishesListService } from "../../state/wishes/wishes-list.service";
import { NotificationsService } from "../../state/app/notifications.service";
import { ListComponent } from "./list.component";

describe("ListComponent (page d'une liste : logique)", () => {
  const user$ = new BehaviorSubject<any>(null);
  const wishService = { refreshList: vi.fn(), add: vi.fn() };
  const lists = { archiveWishList: vi.fn() };
  const colors = { setColorFromUrl: vi.fn() };
  const snack = { open: vi.fn() };
  const router = { navigate: vi.fn() };
  const dialog = { open: vi.fn() };
  const notifications = { markListSeen: vi.fn(), chargement: () => of(false) };
  const route = {
    snapshot: { url: ["noel", "toOffer"], params: { listId: "noel" } },
    params: of({ listId: "noel" }),
    queryParamMap: of(convertToParamMap({}))
  };
  let cmp: ListComponent;
  let store: WishStore;

  beforeEach(() => {
    vi.clearAllMocks();
    user$.next(null);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        ListComponent,
        { provide: WishService, useValue: wishService },
        { provide: WishListApiService, useValue: {} },
        { provide: DemoService, useValue: {} },
        { provide: DemoQuery, useValue: { selectAll: () => of([{ id: 9 }]), selectLoading: () => of(false) } },
        { provide: ActivatedRoute, useValue: route },
        { provide: Router, useValue: router },
        { provide: AuthService, useValue: { user: user$ } },
        { provide: MatDialog, useValue: dialog },
        { provide: WishesListService, useValue: lists },
        { provide: ColorManagementService, useValue: colors },
        { provide: NotificationsService, useValue: notifications },
        { provide: MatSnackBar, useValue: snack }
      ]
    });
    store = TestBed.inject(WishStore);
    cmp = TestBed.inject(ListComponent);
  });

  it("image de fond : défaut, relative aux assets, ou URL absolue", () => {
    cmp.list.set({} as any);
    expect(cmp.getUrlImage()).toBe("assets/img/default.jpg");
    cmp.list.set({ picture: "img/noel.jpg" } as any);
    expect(cmp.getUrlImage()).toBe("assets/img/noel.jpg");
    cmp.list.set({ picture: "https://x.fr/a.png" } as any);
    expect(cmp.listBackgroundImg()).toBe("url(https://x.fr/a.png)");
  });

  it("ngOnInit : charge les couleurs de la liste du store, une seule fois par image", () => {
    cmp.ngOnInit();
    expect(colors.setColorFromUrl).toHaveBeenCalledTimes(1);
    store.update({ wishList: { name: "noel", picture: "img/noel.jpg" } as any });
    expect(cmp.list().name).toBe("noel");
    expect(colors.setColorFromUrl).toHaveBeenLastCalledWith("assets/img/noel.jpg");
    store.update({ wishList: { name: "noel", picture: "img/noel.jpg", title: "Noël" } as any });
    expect(colors.setColorFromUrl).toHaveBeenCalledTimes(2);
  });

  it("ne marque que la liste chargée et visible", () => {
    const visibilite = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    try {
      cmp.ngOnInit();
      store.setLoading(false);
      expect(notifications.markListSeen).not.toHaveBeenCalled();
      store.update({ wishList: { name: "autre" } });
      expect(notifications.markListSeen).not.toHaveBeenCalled();
      store.update({ wishList: { name: "noel" } });
      expect(notifications.markListSeen).not.toHaveBeenCalled();
      visibilite.mockReturnValue("visible");
      cmp.lireListeVisible();
      expect(notifications.markListSeen).toHaveBeenCalledExactlyOnceWith("noel");
    } finally { visibilite.mockRestore(); }
  });

  it("une connexion en cours de page recharge la liste (nom et identifiant de la route)", () => {
    cmp.ngOnInit();
    user$.next({ email: "m@x.fr" });
    expect(wishService.refreshList).toHaveBeenCalledWith("noeltoOffer", "noel");
  });

  it("une déconnexion ne recharge pas", () => {
    cmp.ngOnInit();
    user$.next({ email: "m@x.fr" });
    wishService.refreshList.mockClear();
    user$.next(null);
    expect(wishService.refreshList).not.toHaveBeenCalled();
  });

  it("ajout d'une envie : boîte puis création avec l'identifiant de la liste ; annulation sans création", () => {
    dialog.open.mockReturnValueOnce({ afterClosed: () => of({ label: "Vélo" }) });
    cmp.addWish();
    expect(wishService.add).toHaveBeenCalledWith("noel", { label: "Vélo" });
    wishService.add.mockClear();
    dialog.open.mockReturnValueOnce({ afterClosed: () => of(null) });
    cmp.addWish();
    expect(wishService.add).not.toHaveBeenCalled();
  });

  it("archivage réussi : message puis retour à l'accueil", () => {
    cmp.list.set({ name: "noel" } as any);
    lists.archiveWishList.mockReturnValue(of({}));
    cmp.archiveList();
    expect(lists.archiveWishList).toHaveBeenCalledWith("noel");
    expect(snack.open).toHaveBeenCalledWith(expect.stringContaining("archivé"));
    expect(router.navigate).toHaveBeenCalledWith(["/"]);
  });

  it("archivage en erreur : message d'erreur, pas de navigation", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    cmp.list.set({ name: "noel" } as any);
    lists.archiveWishList.mockReturnValue(throwError(() => new Error("500")));
    cmp.archiveList();
    expect(snack.open).toHaveBeenCalledWith(expect.stringContaining("Erreur"));
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it("doNothing neutralise l'évènement", () => {
    const ev = { preventDefault: vi.fn(), stopPropagation: vi.fn() };
    expect(cmp.doNothing(ev)).toBe(false);
    expect(ev.preventDefault).toHaveBeenCalled();
    expect(ev.stopPropagation).toHaveBeenCalled();
  });
});
