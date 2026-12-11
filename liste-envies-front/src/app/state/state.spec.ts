import { TestBed } from "@angular/core/testing";
import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { akitaConfig } from "@datorama/akita";
import { firstValueFrom } from "rxjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WishItemState } from "../models/WishItem";
import { NotificationsQuery } from "./app/notifications.query";
import { NotificationsService } from "./app/notifications.service";
import { NotificationsStore } from "./app/notifications.store";
import { UserQuery } from "./app/user.query";
import { UserStore } from "./app/user.store";
import { MyWishQuery } from "./wishes/my-wish/my-wish.query";
import { MyWishStore } from "./wishes/my-wish/my-wish.store";
import { WishQuery } from "./wishes/wish.query";
import { WishStore } from "./wishes/wish.store";
import { WishesListQuery } from "./wishes/wishes-list.query";
import { WishesListStore } from "./wishes/wishes-list.store";

// Même configuration globale que app.module.ts : sans elle reset() est ignoré.
akitaConfig({ resettable: true });

describe("MyWishQuery (panier, archives, corbeille)", () => {
  let store: MyWishStore;
  let query: MyWishQuery;

  beforeEach(() => {
    TestBed.resetTestingModule();
    store = TestBed.inject(MyWishStore);
    query = TestBed.inject(MyWishQuery);
    store.set([
      { id: 1, state: WishItemState.ACTIVE, userGiven: true, date: 1 },
      { id: 2, state: WishItemState.ACTIVE, userGiven: false, date: 2 },
      { id: 3, state: WishItemState.ARCHIVED, date: 3 },
      { id: 4, state: WishItemState.ARCHIVED, date: 4 },
      { id: 5, state: WishItemState.DELETED, date: 5 }
    ] as any);
  });

  it("compte le panier : envies actives que l'utilisateur offre", async () => {
    expect(await firstValueFrom(query.countBasket())).toBe(1);
  });

  it("compte les archives et la corbeille", async () => {
    expect(await firstValueFrom(query.countArchive())).toBe(2);
    expect(await firstValueFrom(query.countTrash())).toBe(1);
  });

  it("sélectionne par type, triés par date décroissante", async () => {
    const basket = await firstValueFrom(query.selectForType("BASKET"));
    expect(basket.map(w => w.id)).toEqual([1]);
    const archive = await firstValueFrom(query.selectForType("ARCHIVE"));
    expect(archive.map(w => w.id)).toEqual([4, 3]);
    const trash = await firstValueFrom(query.selectForType("TRASH"));
    expect(trash.map(w => w.id)).toEqual([5]);
  });
});

describe("WishStore / WishQuery", () => {
  let store: WishStore;
  let query: WishQuery;

  beforeEach(() => {
    TestBed.resetTestingModule();
    store = TestBed.inject(WishStore);
    query = TestBed.inject(WishQuery);
  });

  it("démarre avec aucune liste chargée", () => {
    expect(query.isFullWishListLoaded()).toBe(false);
    expect(query.isToOfferListLoaded()).toBe(false);
    expect(query.isArchiveListLoaded()).toBe(false);
  });

  it("marque chaque chargement indépendamment", () => {
    store.setLoadedToOffer();
    expect(query.isToOfferListLoaded()).toBe(true);
    expect(query.isArchiveListLoaded()).toBe(false);
    store.setLoadedArchive();
    expect(query.isArchiveListLoaded()).toBe(true);
    store.setLoadedToFull(true);
    expect(query.isFullWishListLoaded()).toBe(true);
    store.setLoadedToFull(false);
    expect(query.isFullWishListLoaded()).toBe(false);
  });

  it("setReload remet tous les indicateurs à faux", () => {
    store.setLoadedToOffer();
    store.setLoadedArchive();
    store.setLoadedToFull(true);
    store.setReload();
    expect(query.isToOfferListLoaded()).toBe(false);
    expect(query.isArchiveListLoaded()).toBe(false);
    expect(query.isFullWishListLoaded()).toBe(false);
  });

  it("selectIsActive suit l'envie active", async () => {
    store.set([{ id: 1 }, { id: 2 }] as any);
    store.setActive(1);
    expect(await firstValueFrom(query.selectIsActive(1))).toBe(true);
    expect(await firstValueFrom(query.selectIsActive(2))).toBe(false);
  });

  it("selectWish expose la liste courante", async () => {
    store.update({ wishList: { name: "noel", title: "Noël" } });
    expect(await firstValueFrom(query.selectWish())).toEqual({
      name: "noel",
      title: "Noël"
    });
  });
});

describe("WishesListStore / WishesListQuery", () => {
  it("indexe les listes par nom et les trie par titre", async () => {
    TestBed.resetTestingModule();
    const store = TestBed.inject(WishesListStore);
    const query = TestBed.inject(WishesListQuery);
    store.set([
      { name: "b", title: "Zèbre" },
      { name: "a", title: "Abeille" }
    ] as any);
    expect(query.getEntity("a")?.title).toBe("Abeille");
    const all = await firstValueFrom(query.selectAll());
    expect(all.map(l => l.name)).toEqual(["a", "b"]);
  });
});

describe("UserStore / UserQuery", () => {
  it("état initial déconnecté", () => {
    TestBed.resetTestingModule();
    const query = TestBed.inject(UserQuery);
    expect(query.getValue()).toEqual({ user: null, token: "" });
  });

  it("se met à jour à la connexion", () => {
    TestBed.resetTestingModule();
    const store = TestBed.inject(UserStore);
    const query = TestBed.inject(UserQuery);
    store.update({ user: { email: "a@b.fr" } as any, token: "t" });
    expect(query.getValue().user?.email).toBe("a@b.fr");
    expect(query.getValue().token).toBe("t");
  });
});

describe("NotificationsService", () => {
  let service: NotificationsService;
  let query: NotificationsQuery;
  let store: NotificationsStore;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(NotificationsService);
    query = TestBed.inject(NotificationsQuery);
    store = TestBed.inject(NotificationsStore);
  });

  const n = (date: number, listId = "l") =>
    ({ id: String(date), date, listId, message: "x" }) as any;

  it("ajoute des notifications, les plus récentes en premier", async () => {
    service.add([n(1), n(2)]);
    service.add([n(1), n(2), n(3)]);
    const all = await firstValueFrom(query.selectAll());
    expect(all.map(x => x.date)).toEqual([3, 2, 1]);
  });

  it("met à jour et supprime une notification", () => {
    service.add([n(1), n(2)]);
    service.update("1", { message: "modifié" } as any);
    expect(query.getEntity("1")?.message).toBe("modifié");
    service.remove("1");
    expect(query.getEntity("1")).toBeUndefined();
    expect(query.getCount()).toBe(1);
  });

  it("la pastille compte seulement les notifications non lues", async () => {
    service.add([{ ...n(1), unread: false }, { ...n(2), unread: true }, { ...n(3), unread: true }, n(4)]);
    expect(await firstValueFrom(query.selectUnreadCount())).toBe(2);
  });

  it("la pastille d'une liste compte seulement les non lues de cette liste", async () => {
    service.add([
      { ...n(1, "noel"), unread: true },
      { ...n(2, "noel"), unread: false },
      { ...n(3, "noel"), unread: false },
      { ...n(4, "anniv"), unread: true }
    ]);
    expect(await firstValueFrom(query.selectUnreadCountByList("noel"))).toBe(1);
    expect(await firstValueFrom(query.selectUnreadCountByList("anniv"))).toBe(1);
    expect(await firstValueFrom(query.selectUnreadCountByList("autre"))).toBe(0);
  });

  it("un nouvel envoi du serveur met à jour l'état lu d'une notification déjà connue (pas de doublon)", async () => {
    service.add([{ ...n(5), unread: true }]);
    service.add([{ ...n(5), unread: false }]);
    expect(query.getCount()).toBe(1);
    expect(await firstValueFrom(query.selectUnreadCount())).toBe(0);
  });

  it("markAllSeen : seuls les identifiants du clic changent après confirmation", async () => {
    TestBed.inject(UserStore).update({ user: { email: "camille@exemple.fr" } as any });
    const http = TestBed.inject(HttpTestingController);
    service.add([{ ...n(100), unread: false }, { ...n(200), unread: true }, { ...n(300), unread: true }]);
    service.markAllSeen();
    expect(await firstValueFrom(query.selectUnreadCount())).toBe(2);
    const req = http.expectOne(r => r.urlWithParams === "/api/utilisateur/camille%40exemple.fr/notifications/read-ids");
    expect(req.request.method).toBe("POST");
    expect(req.request.body).toEqual(["300", "200"]);
    service.add([{ ...n(400), unread: true }, { ...n(300), unread: true }, { ...n(200), unread: true }]);
    req.flush(["300", "200"]);
    service.add([{ ...n(400), unread: true }, { ...n(300), unread: true }, { ...n(200), unread: true }]);
    expect(await firstValueFrom(query.selectUnreadCount())).toBe(1);
    http.verify();
  });

  it("markAllSeen sans notification non lue : aucun appel serveur", () => {
    const http = TestBed.inject(HttpTestingController);
    service.add([{ ...n(1), unread: false }]);
    service.markAllSeen();
    http.expectNone(() => true);
  });

  it("markListSeen : seules les notifications de la liste consultée sont lues, le serveur reçoit seulement les identifiants concernés", async () => {
    TestBed.inject(UserStore).update({ user: { email: "camille@exemple.fr" } as any });
    const http = TestBed.inject(HttpTestingController);
    service.add([
      { ...n(100, "noel"), unread: true },
      { ...n(200, "anniv"), unread: true },
      { ...n(300, "noel"), unread: true }
    ]);
    service.markListSeen("noel");
    const req = http.expectOne(r => r.urlWithParams.endsWith("/notifications/read-ids"));
    expect(req.request.body).toEqual(["300", "100"]);
    req.flush(["300", "100"]);
    expect(await firstValueFrom(query.selectUnreadCount())).toBe(1);
    expect(query.getEntity("200")?.unread).toBe(true);
    http.verify();
  });

  it("markListSeen sur une liste sans non lue : aucun appel serveur", () => {
    const http = TestBed.inject(HttpTestingController);
    service.add([{ ...n(1, "noel"), unread: false }]);
    service.markListSeen("noel");
    http.expectNone(() => true);
  });

  it("ne relit à la reconnexion que les alertes affichées, même si deux alertes ont la même date", async () => {
    const email = "alice@example.test";
    localStorage.clear();
    TestBed.inject(UserStore).update({ user: { email } as any });
    const http = TestBed.inject(HttpTestingController);
    service.add([{ ...n(200), id: "21", unread: true }, { ...n(200), id: "22", unread: true }]);
    service.enregistrerAffichage(["21"]);
    service.reprendreSession();
    http.expectNone(() => true);
    service.terminerSession();
    service.reset();
    service.reprendreSession();
    const req = http.expectOne(r => r.url.endsWith("/notifications/read-ids"));
    expect(req.request.body).toEqual(["21"]);
    req.flush(["21"]);
    service.add([{ ...n(200), id: "21", unread: true }, { ...n(200), id: "22", unread: true }, { ...n(300), id: "23", unread: true }]);
    expect(query.getEntity("21")?.unread).toBe(false);
    expect(await firstValueFrom(query.selectUnreadCount())).toBe(2);
    service.reprendreSession();
    http.verify();
    localStorage.clear();
  });

  it("attend deux heures depuis le dernier onglet visible, sans compter une actualisation comme une nouvelle session", () => {
    const heure = 60 * 60 * 1000;
    let maintenant = Date.now();
    const horloge = vi.spyOn(Date, "now").mockImplementation(() => maintenant);
    const email = "noa@example.test";
    const cle = `notifications-session-v1:${email}`;
    localStorage.removeItem(cle);
    try {
      TestBed.inject(UserStore).update({ user: { email } as any });
      const http = TestBed.inject(HttpTestingController);
      service.add([{ ...n(200), unread: true }, { ...n(300), unread: true }]);
      service.enregistrerAffichage(["200"]);
      maintenant += 2 * heure - 1;
      service.reprendreSession();
      http.expectNone(() => true);
      service.reset();
      service.reprendreSession();
      http.expectNone(() => true);
      maintenant += 2 * heure;
      service.reprendreSession();
      const req = http.expectOne(r => r.url.endsWith("/notifications/read-ids"));
      expect(req.request.body).toEqual(["200"]);
      req.flush(["200"]);
      http.verify();
    } finally { horloge.mockRestore(); localStorage.removeItem(cle); }
  });

  it("reset vide la liste (resettable activé comme dans app.module.ts)", () => {
    service.add([n(1)]);
    service.reset();
    expect(query.getCount()).toBe(0);
    expect(store).toBeTruthy();
  });
});
