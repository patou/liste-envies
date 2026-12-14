import "../testing/dom-polyfills";
import { BreakpointObserver } from "@angular/cdk/layout";
import { TestBed } from "@angular/core/testing";
import { Auth } from "@angular/fire/auth";
import { ActivatedRoute, Router } from "@angular/router";
import { BehaviorSubject, of } from "rxjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MatSidenav } from "@angular/material/sidenav";
import { NotExistsComponent } from "./not-exists/not-exists.component";
import { ConnectComponent } from "./connect/connect.component";
import { HomeComponent } from "./home/home.component";
import { ReceivedComponent } from "./received/received.component";
import { PageNavComponent } from "../component/page-nav/page-nav.component";
import { AuthService } from "../service/auth.service";
import { ColorManagementService } from "../service/color-management.service";
import { LoginPopUpService } from "../service/login-pop-up.service";
import { UserQuery } from "../state/app/user.query";
import { UserStore } from "../state/app/user.store";
import { NotificationsQuery } from "../state/app/notifications.query";
import { MyWishQuery } from "../state/wishes/my-wish/my-wish.query";
import { WishQuery } from "../state/wishes/wish.query";
import { WishService } from "../state/wishes/wish.service";
import { WishesListQuery } from "../state/wishes/wishes-list.query";
import { WishesListService } from "../state/wishes/wishes-list.service";

const user$ = new BehaviorSubject<any>(null);
const router = { navigate: vi.fn(), navigateByUrl: vi.fn() };
const popup = { openLoginPopUp: vi.fn() };
const colors = { applyDefaultColor: vi.fn() };
const listsService = {
  getWishListsIfNotLoaded: vi.fn(),
  searchList: vi.fn(),
  selectAllByFilters: vi.fn(() => of([]))
};

function setup(cmp: any, extra: any[] = []) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      cmp,
      { provide: AuthService, useValue: { user: user$, logout: vi.fn() } },
      { provide: Router, useValue: router },
      { provide: LoginPopUpService, useValue: popup },
      { provide: ColorManagementService, useValue: colors },
      { provide: WishesListService, useValue: listsService },
      ...extra
    ]
  });
  return TestBed.inject(cmp) as any;
}

beforeEach(() => {
  vi.clearAllMocks();
  user$.next(null);
});

describe("NotExistsComponent (liste inexistante)", () => {
  const route = (name: string | null) => ({
    snapshot: { queryParamMap: { get: () => name } }
  });

  it("récupère le nom demandé dans l'URL", () => {
    const c = setup(NotExistsComponent, [{ provide: ActivatedRoute, useValue: route("noel") }]);
    c.ngOnInit();
    expect(c.name).toBe("noel");
  });

  it("connexion réussie : redirige vers la création avec le nom", () => {
    const c = setup(NotExistsComponent, [{ provide: ActivatedRoute, useValue: route("noel") }]);
    c.ngOnInit();
    popup.openLoginPopUp.mockReturnValue(of({ email: "a@b.fr" }));
    c.connect();
    expect(router.navigate).toHaveBeenCalledWith(["/", "addList"], { queryParams: { name: "noel" } });
  });

  it("connexion annulée : retour à l'accueil", () => {
    const c = setup(NotExistsComponent, [{ provide: ActivatedRoute, useValue: route("noel") }]);
    c.ngOnInit();
    popup.openLoginPopUp.mockReturnValue(of(null));
    c.connect();
    expect(router.navigate).toHaveBeenCalledWith(["/"]);
    expect(router.navigate).not.toHaveBeenCalledWith(["/", "addList"], expect.anything());
  });
});

describe("HomeComponent (accueil)", () => {
  it("applique la couleur par défaut et charge les listes si besoin", () => {
    const c = setup(HomeComponent, [
      { provide: WishesListQuery, useValue: { selectAll: () => of([]), selectLoading: () => of(false) } }
    ]);
    c.ngOnInit();
    expect(colors.applyDefaultColor).toHaveBeenCalled();
    expect(listsService.getWishListsIfNotLoaded).toHaveBeenCalled();
    let loading: any;
    c.loading$.subscribe((v: any) => (loading = v));
    expect(loading).toBe(false);
  });

  it("le bouton connexion ouvre la fenêtre de connexion", () => {
    const c = setup(HomeComponent, [
      { provide: WishesListQuery, useValue: { selectAll: () => of([]), selectLoading: () => of(false) } }
    ]);
    popup.openLoginPopUp.mockReturnValue(of(null));
    c.connect();
    expect(popup.openLoginPopUp).toHaveBeenCalled();
  });

  it("nombre de colonnes selon la taille d'écran", () => {
    const cases: [string, number][] = [
      ["(min-width: 1920px)", 4],
      ["(min-width: 1280px) and (max-width: 1919.98px)", 3],
      ["(min-width: 960px) and (max-width: 1279.98px)", 2],
      ["(min-width: 600px) and (max-width: 959.98px)", 1]
    ];
    for (const [query, expected] of cases) {
      const c = setup(HomeComponent, [
        { provide: WishesListQuery, useValue: {} },
        {
          provide: BreakpointObserver,
          useValue: { observe: () => of({ matches: true, breakpoints: { [query]: true } }) }
        }
      ]);
      let n: any;
      c.column$.subscribe((v: any) => (n = v));
      expect(n).toBe(expected);
    }
  });
});

describe("ReceivedComponent (cadeaux reçus)", () => {
  const wishService = { getReceived: vi.fn() };
  const q = { selectAll: () => of([{ id: 1 }]), selectLoading: () => of(false) };

  it("charge les cadeaux reçus seulement pour un utilisateur identifié", () => {
    const c = setup(ReceivedComponent, [
      { provide: WishService, useValue: wishService },
      { provide: WishQuery, useValue: q },
      { provide: ActivatedRoute, useValue: {} }
    ]);
    c.ngOnInit();
    expect(wishService.getReceived).not.toHaveBeenCalled();
    user$.next({ email: "a@b.fr" }); // sans uid
    expect(wishService.getReceived).not.toHaveBeenCalled();
    user$.next({ uid: "u1" });
    expect(wishService.getReceived).toHaveBeenCalledWith(false);
    expect(colors.applyDefaultColor).toHaveBeenCalled();
  });
});

describe("ConnectComponent", () => {
  it("redirige vers l'accueil dès qu'un utilisateur est connecté", () => {
    const c = setup(ConnectComponent, [{ provide: Auth, useValue: {} }]);
    // Le composant et le test doivent utiliser le store du même injecteur actif.
    const store = TestBed.inject(UserStore);
    c.ngOnInit();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    store.update({
      user: {
        uid: "u1",
        email: "camille@example.test",
        displayName: "Camille",
        phoneNumber: null,
        photoURL: null,
        providerId: "password"
      }
    });
    expect(router.navigateByUrl).toHaveBeenCalledWith("/");
  });

  it("échec de connexion Google : erreur journalisée, pas de plantage", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const c = setup(ConnectComponent, [
      { provide: Auth, useValue: {} },
      { provide: UserQuery, useValue: {} }
    ]);
    await expect(c.signInWithGoogle()).resolves.toBeUndefined();
    expect(err).toHaveBeenCalled();
  });

  it("le bouton connexion ouvre la fenêtre de connexion", () => {
    const c = setup(ConnectComponent, [
      { provide: Auth, useValue: {} },
      { provide: UserQuery, useValue: {} }
    ]);
    popup.openLoginPopUp.mockReturnValue(of(null));
    c.connect();
    expect(popup.openLoginPopUp).toHaveBeenCalled();
  });
});

describe("PageNavComponent (menu latéral)", () => {
  const search = (handset: boolean) => ({
    observe: () => of({ matches: handset, breakpoints: {} })
  });
  const mk = (handset = false) => {
    const lq = { selectCount: () => of(2), selectLoading: () => of(false), selectActiveId: () => of("noel") };
    return setup(PageNavComponent, [
      { provide: BreakpointObserver, useValue: search(handset) },
      { provide: WishesListQuery, useValue: lq },
      { provide: NotificationsQuery, useValue: { selectCount: () => of(3), selectUnreadCount: () => of(3) } },
      {
        provide: MyWishQuery,
        useValue: { countBasket: () => of(4), countArchive: () => of(5), countTrash: () => of(6) }
      }
    ]);
  };

  it("expose les compteurs (listes, notifications, panier, archives, corbeille)", () => {
    const c = mk();
    c.ngOnInit();
    const got: any = {};
    for (const k of ["myListCount$", "otherListCount$", "notifsCount$", "basketCount$", "archiveCount$", "trashCount$", "activeList$"])
      c[k].subscribe((v: any) => (got[k] = v));
    expect(got).toEqual({
      myListCount$: 2,
      otherListCount$: 2,
      notifsCount$: 3,
      basketCount$: 4,
      archiveCount$: 5,
      trashCount$: 6,
      activeList$: "noel"
    });
  });

  it("la recherche appelle searchList (texte) ou la remet à zéro (objet sélectionné)", async () => {
    vi.useFakeTimers();
    const c = mk();
    c.ngOnInit();
    c.selectListControl.setValue("No");
    vi.advanceTimersByTime(300);
    expect(listsService.searchList).toHaveBeenLastCalledWith("No");
    c.selectListControl.setValue({ name: "noel" });
    vi.advanceTimersByTime(300);
    expect(listsService.searchList).toHaveBeenLastCalledWith("");
    vi.useRealTimers();
  });

  it("navigation : liste choisie, à propos, déconnexion, connexion", () => {
    const c = mk();
    c.ngOnInit();
    c.isOpened = true;
    c.goToList({ option: { value: "noel" } });
    expect(c.isOpened).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(["/", "noel"]);
    c.goToAboutPage();
    expect(router.navigateByUrl).toHaveBeenCalledWith("/about");
    popup.openLoginPopUp.mockReturnValue(of(null));
    c.connect();
    expect(popup.openLoginPopUp).toHaveBeenCalled();
    c.logout();
    c.signOut();
    expect(c.trackByFn(0, { name: "x" })).toBe("x");
  });

  it("nouvelle liste : directe sur grand écran, tiroir fermé d'abord sur mobile", async () => {
    const c = mk(false);
    c.isHandset = false;
    const drawer = { close: vi.fn(() => Promise.resolve()) } as unknown as MatSidenav;
    c.newList(drawer);
    expect(router.navigateByUrl).toHaveBeenCalledWith("/addList");
    expect(drawer.close).not.toHaveBeenCalled();
    router.navigateByUrl.mockClear();
    c.isHandset = true;
    c.newList(drawer);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    await Promise.resolve();
    await Promise.resolve();
    expect(drawer.close).toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith("/addList");
  });

  it("panneau de droite : ouverture sur un onglet, fermeture", () => {
    const c = mk();
    c.openRightSidePanel(2);
    expect(c.openedRightSideNav).toBe(true);
    expect(c.selectedTabsRightSidebar).toBe(2);
    c.closeRightSidePanel();
    expect(c.openedRightSideNav).toBe(false);
    expect(c.links[0].text).toBe("En savoir plus");
    c.links[0].callback();
    expect(router.navigateByUrl).toHaveBeenCalledWith("/about");
  });
});
