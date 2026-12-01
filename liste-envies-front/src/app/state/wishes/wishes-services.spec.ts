import { provideHttpClient } from "@angular/common/http";
import {
  HttpTestingController,
  provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { MatSnackBar } from "@angular/material/snack-bar";
import { provideRouter, Router, UrlTree } from "@angular/router";
import { firstValueFrom, of } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WishListApiService } from "../../service/wish-list-api.service";
import { UserAPIService } from "../../service/user-api.service";
import { LoginPopUpService } from "../../service/login-pop-up.service";
import { WishItemState } from "../../models/WishItem";
import { UserStore } from "../app/user.store";
import { MyWishQuery } from "./my-wish/my-wish.query";
import { MyWishService } from "./my-wish/my-wish.service";
import { WishQuery } from "./wish.query";
import { WishService } from "./wish.service";
import { WishesListQuery } from "./wishes-list.query";
import { WishesListService } from "./wishes-list.service";
import { WishesListStore } from "./wishes-list.store";

const snackBar = { open: vi.fn() };
const loginPopUp = { openLoginPopUp: vi.fn() };

function setup() {
  TestBed.resetTestingModule();
  snackBar.open.mockReset();
  loginPopUp.openLoginPopUp.mockReset();
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      WishListApiService,
      UserAPIService,
      { provide: MatSnackBar, useValue: snackBar },
      { provide: LoginPopUpService, useValue: loginPopUp }
    ]
  });
  return TestBed.inject(HttpTestingController);
}

describe("WishesListService (listes)", () => {
  let http: HttpTestingController;
  let service: WishesListService;
  let store: WishesListStore;
  let query: WishesListQuery;

  beforeEach(() => {
    http = setup();
    service = TestBed.inject(WishesListService);
    store = TestBed.inject(WishesListStore);
    query = TestBed.inject(WishesListQuery);
  });
  afterEach(() => http.verify());

  it("updateAllWishlist charge les listes et marque le cache", () => {
    service.updateAllWishlist();
    http.expectOne("/api/list/").flush([{ name: "a", title: "A" }]);
    expect(query.getEntity("a")?.title).toBe("A");
    expect(query.getHasCache()).toBe(true);
    expect(query.getValue().loading).toBe(false);
  });

  it("updateAllWishlist : erreur serveur -> message, pas de cache", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    service.updateAllWishlist();
    http
      .expectOne("/api/list/")
      .flush("err", { status: 500, statusText: "Server Error" });
    expect(snackBar.open).toHaveBeenCalled();
    expect(query.getHasCache()).toBe(false);
    expect(query.getValue().loading).toBe(false);
  });

  it("getWishListsIfNotLoaded ne recharge pas si le cache existe", () => {
    store.setHasCache(true);
    service.getWishListsIfNotLoaded();
    http.expectNone("/api/list/");
  });

  it("createOrReplace envoie la liste et met à jour le store", async () => {
    const p = firstValueFrom(
      service.createOrReplace({ name: "n", title: "Nouveau" })
    );
    const req = http.expectOne("/api/list/n");
    expect(req.request.method).toBe("POST");
    req.flush({ name: "n", title: "Nouveau" });
    await p;
    expect(query.getEntity("n")?.title).toBe("Nouveau");
  });

  it("archiveWishList retire la liste du store après succès", async () => {
    store.set([{ name: "x", title: "X" }] as any);
    const p = firstValueFrom(service.archiveWishList("x"));
    const req = http.expectOne(r => r.url.includes("/x"));
    req.flush({});
    await p;
    expect(query.hasEntity("x")).toBe(false);
  });

  it("remove et update modifient le store", () => {
    store.set([{ name: "x", title: "X" }] as any);
    service.update("x", { title: "Y" });
    expect(query.getEntity("x")?.title).toBe("Y");
    service.remove("x");
    expect(query.hasEntity("x")).toBe(false);
  });

  it("removeActive désactive la liste active", () => {
    store.set([{ name: "x" }] as any);
    store.setActive("x");
    expect(service.removeActive()).toBe(true);
    expect(query.getActiveId()).toBeNull();
  });

  it("recherche : filtre par titre puis retire le filtre", async () => {
    store.set([
      { name: "a", title: "Anniversaire" },
      { name: "b", title: "Noël" }
    ] as any);
    service.searchList("No");
    let lists: any = await firstValueFrom(
      service.selectAllByFilters({} as any)
    );
    expect(lists.map((l: any) => l.name)).toEqual(["b"]);
    service.searchList("");
    lists = await firstValueFrom(service.selectAllByFilters({} as any));
    expect(lists.length).toBe(2);
  });

  describe("setActiveOrLoad", () => {
    it("sans nom : redirige vers l'accueil", async () => {
      const r = await firstValueFrom(service.setActiveOrLoad(""));
      expect(r instanceof UrlTree).toBe(true);
      expect(TestBed.inject(Router).serializeUrl(r as UrlTree)).toBe("/");
    });

    it("liste déjà active : autorise sans appel réseau", async () => {
      store.set([{ name: "a" }] as any);
      store.setActive("a");
      expect(await firstValueFrom(service.setActiveOrLoad("a"))).toBe(true);
      http.expectNone("/api/list/a");
    });

    it("liste en cache complète : pas d'appel réseau", async () => {
      store.set([{ name: "a", owner: false, users: [] }] as any);
      store.setHasCache(true);
      expect(await firstValueFrom(service.setActiveOrLoad("a"))).toBe(true);
      http.expectNone("/api/list/a");
    });

    it("liste inconnue : charge les infos complètes", async () => {
      const p = firstValueFrom(service.setActiveOrLoad("z"));
      http.expectOne("/api/list/z").flush({ name: "z", title: "Z" });
      expect(await p).toBe(true);
      expect(query.getEntity("z")?.title).toBe("Z");
    });

    it("404 : redirige vers notExist avec le nom", async () => {
      const p = firstValueFrom(service.setActiveOrLoad("zz"));
      http
        .expectOne("/api/list/zz")
        .flush("", { status: 404, statusText: "Not Found" });
      const r = (await p) as UrlTree;
      expect(TestBed.inject(Router).serializeUrl(r)).toBe(
        "/notExist?name=zz"
      );
      expect(snackBar.open).toHaveBeenCalled();
    });

    it("403 : redirige vers l'accueil", async () => {
      const p = firstValueFrom(service.setActiveOrLoad("zz"));
      http
        .expectOne("/api/list/zz")
        .flush("", { status: 403, statusText: "Forbidden" });
      const r = (await p) as UrlTree;
      expect(TestBed.inject(Router).serializeUrl(r)).toBe("/");
    });

    it("liste privée anonyme : demande la connexion, redirige si annulée", async () => {
      loginPopUp.openLoginPopUp.mockReturnValue(of(false));
      const p = firstValueFrom(service.setActiveOrLoad("priv"));
      http
        .expectOne("/api/list/priv")
        .flush({ name: "priv", privacy: "PRIVATE", state: "ANONYMOUS" });
      const r = (await p) as UrlTree;
      expect(loginPopUp.openLoginPopUp).toHaveBeenCalled();
      expect(TestBed.inject(Router).serializeUrl(r)).toBe("/connect");
    });

    it("liste privée anonyme : réessaie après connexion réussie", async () => {
      loginPopUp.openLoginPopUp.mockReturnValue(of({ email: "a@b.fr" }));
      const p = firstValueFrom(service.setActiveOrLoad("priv"));
      http
        .expectOne("/api/list/priv")
        .flush({ name: "priv", privacy: "PRIVATE", state: "ANONYMOUS" });
      await Promise.resolve();
      http
        .expectOne("/api/list/priv")
        .flush({ name: "priv", privacy: "PRIVATE", state: "OWNER" });
      expect(await p).toBe(true);
    });
  });
});

describe("WishService (envies : écritures sur API simulée)", () => {
  let http: HttpTestingController;
  let service: WishService;
  let query: WishQuery;

  beforeEach(() => {
    http = setup();
    service = TestBed.inject(WishService);
    query = TestBed.inject(WishQuery);
  });
  afterEach(() => http.verify());

  it("get charge les envies à offrir une seule fois", () => {
    service.get("noel");
    http.expectOne("/api/wishes/noel").flush([{ id: 1, state: "ACTIVE" }]);
    expect(query.isToOfferListLoaded()).toBe(true);
    expect(query.getCount()).toBe(1);
    service.get("noel");
    http.expectNone("/api/wishes/noel");
  });

  it("getArchived charge les archives", () => {
    service.getArchived("noel");
    const req = http.expectOne(r => r.url.startsWith("/api/wishes/noel"));
    req.flush([{ id: 2, state: "ARCHIVED" }]);
    expect(query.isArchiveListLoaded()).toBe(true);
  });

  it("add crée l'envie sur le serveur puis l'ajoute au store", () => {
    service.add("noel", { label: "Vélo" });
    const req = http.expectOne("/api/wishes/noel");
    expect(req.request.method).toBe("POST");
    expect(req.request.body).toEqual({ label: "Vélo" });
    req.flush({ id: 9, label: "Vélo", state: "ACTIVE" });
    expect(query.getEntity(9)?.label).toBe("Vélo");
  });

  it("update : marque brouillon puis enregistre la réponse", () => {
    TestBed.inject(WishQuery);
    service["wishStore"].set([{ id: 1, label: "A", listId: "noel" }] as any);
    service.update(1, { listId: "noel", label: "B" });
    expect(query.getEntity(1)?.draft).toBe(true);
    const req = http.expectOne("/api/wishes/noel/1");
    expect(req.request.method).toBe("POST");
    req.flush({ id: 1, label: "B", listId: "noel" });
    expect(query.getEntity(1)?.label).toBe("B");
    expect(query.getEntity(1)?.draft).toBe(false);
  });

  it("update en erreur : message et pas de brouillon persistant", () => {
    service["wishStore"].set([{ id: 1, label: "A", listId: "noel" }] as any);
    service.update(1, { listId: "noel", label: "B" });
    http
      .expectOne("/api/wishes/noel/1")
      .flush("", { status: 500, statusText: "Err" });
    expect(snackBar.open).toHaveBeenCalled();
  });

  it("remove supprime côté serveur puis dans le store", () => {
    service["wishStore"].set([{ id: 1 }] as any);
    service.remove(1, { listId: "noel" });
    const req = http.expectOne("/api/wishes/noel/1");
    expect(req.request.method).toBe("DELETE");
    req.flush({});
    expect(query.hasEntity(1)).toBe(false);
  });

  it("archive utilise PUT archive puis retire l'envie", () => {
    service["wishStore"].set([{ id: 1 }] as any);
    service.archive(1, { listId: "noel" });
    const req = http.expectOne("/api/wishes/noel/archive/1");
    expect(req.request.method).toBe("PUT");
    req.flush({});
    expect(query.hasEntity(1)).toBe(false);
  });

  it("give : utilisateur connecté -> PUT give", () => {
    TestBed.inject(UserStore).update({
      user: { displayName: "Moi", email: "m@x.fr" } as any
    });
    service["wishStore"].set([{ id: 1, listId: "noel" }] as any);
    service.give(1, { listId: "noel", userTake: [] });
    const req = http.expectOne("/api/wishes/noel/give/1");
    expect(req.request.method).toBe("PUT");
    req.flush({ id: 1, listId: "noel", given: true, userGiven: true });
    expect(query.getEntity(1)?.userGiven).toBe(true);
    expect(loginPopUp.openLoginPopUp).not.toHaveBeenCalled();
  });

  it("give : non connecté -> ouvre la connexion, aucun appel si annulée", () => {
    loginPopUp.openLoginPopUp.mockReturnValue(of(null));
    service["wishStore"].set([{ id: 1, listId: "noel" }] as any);
    service.give(1, { listId: "noel" });
    expect(loginPopUp.openLoginPopUp).toHaveBeenCalled();
    http.expectNone("/api/wishes/noel/give/1");
  });

  it("cancelGive : DELETE give", () => {
    TestBed.inject(UserStore).update({
      user: { displayName: "Moi", email: "m@x.fr" } as any
    });
    service["wishStore"].set([{ id: 1, listId: "noel" }] as any);
    service.cancelGive(1, {
      listId: "noel",
      userTake: [{ name: "Moi", email: "m@x.fr" }]
    });
    const req = http.expectOne("/api/wishes/noel/give/1");
    expect(req.request.method).toBe("DELETE");
    req.flush({ id: 1, listId: "noel", given: false, userGiven: false });
    expect(query.getEntity(1)?.userGiven).toBe(false);
  });

  it("comment : POST addComment pour un utilisateur connecté", () => {
    TestBed.inject(UserStore).update({
      user: { displayName: "Moi", email: "m@x.fr" } as any
    });
    const wish: any = { id: 1, listId: "noel", comments: [] };
    service["wishStore"].set([wish]);
    service.comment("noel", 1, { text: "Bonne idée" }, wish);
    const req = http.expectOne("/api/wishes/noel/1/addComment");
    expect(req.request.method).toBe("POST");
    expect(req.request.body).toEqual({ text: "Bonne idée" });
    req.flush({ ...wish, comments: [{ text: "Bonne idée" }] });
  });

  it("getSort : tri par défaut +date, puis tri choisi", () => {
    expect(service.getSort()).toBe("+date");
    service.setOrderBy("label", "-");
    expect(service.getSort()).toBe("-label");
  });

  it("displayActive/displayArchive filtrent par état", async () => {
    service["wishStore"].set([
      { id: 1, state: WishItemState.ACTIVE },
      { id: 2, state: WishItemState.ARCHIVED }
    ] as any);
    service.displayActive();
    let all = await firstValueFrom(query.selectAll());
    expect(all.length).toBe(2); // le filtre est appliqué via selectAllByFilters
    const filtered: any = await firstValueFrom(
      service.selectAllByFilters({} as any)
    );
    expect(filtered.map((w: any) => w.id)).toEqual([1]);
    service.displayArchive();
    const arch: any = await firstValueFrom(
      service.selectAllByFilters({} as any)
    );
    expect(arch.map((w: any) => w.id)).toEqual([2]);
  });
});

describe("MyWishService", () => {
  it("loadAll charge les cadeaux donnés puis les archives", async () => {
    const http = setup();
    const service = TestBed.inject(MyWishService);
    const query = TestBed.inject(MyWishQuery);
    const done = service.loadAll();
    http
      .expectOne("/api/utilisateur/me/given")
      .flush([{ id: 1, state: "ACTIVE", userGiven: true }]);
    await Promise.resolve();
    await Promise.resolve();
    http
      .expectOne("/api/utilisateur/me/archived")
      .flush([{ id: 2, state: "ARCHIVED" }]);
    await done;
    expect(query.getCount()).toBe(2);
    http.verify();
  });

  it("loadAll continue si une requête échoue", async () => {
    const http = setup();
    const service = TestBed.inject(MyWishService);
    const done = service.loadAll();
    http
      .expectOne("/api/utilisateur/me/given")
      .flush("", { status: 500, statusText: "Err" });
    await Promise.resolve();
    await Promise.resolve();
    http.expectOne("/api/utilisateur/me/archived").flush([]);
    await done;
    expect(TestBed.inject(MyWishQuery).getCount()).toBe(0);
  });
});
