import "../testing/dom-polyfills";
import { TestBed } from "@angular/core/testing";
import { provideHttpClient } from "@angular/common/http";
import { provideHttpClientTesting } from "@angular/common/http/testing";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { provideRouter } from "@angular/router";
import { akitaConfig } from "@akita-to-ngrx-signals/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationsStore } from "../state/app/notifications.store";
import { MyWishStore } from "../state/wishes/my-wish/my-wish.store";
import { SideOfWishComponent } from "../component/side_of_wish/side-of-wish.component";
import { ListTypeIcon } from "./list-type-icon/list-type-icon.component";
import { PageFooterComponent } from "./page-footer/page-footer.component";
import { WishListItemComponent } from "./wish-list-item/wish-list-item.component";
import { WishListNavItemComponent } from "./wish-list-nav-item/wish-list-nav-item.component";
import { WishListApiService } from "../service/wish-list-api.service";
import { UserAPIService } from "../service/user-api.service";
import { MatDialog } from "@angular/material/dialog";
import { MatSnackBar } from "@angular/material/snack-bar";
import { LoginPopUpService } from "../service/login-pop-up.service";

function mount(cmp: any, inputs: Record<string, any>, extra: any[] = []) {
  akitaConfig({ resettable: true });
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [cmp, NoopAnimationsModule],
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      WishListApiService,
      UserAPIService,
      { provide: MatDialog, useValue: { open: vi.fn() } },
      { provide: MatSnackBar, useValue: { open: vi.fn() } },
      { provide: LoginPopUpService, useValue: { openLoginPopUp: vi.fn() } },
      ...extra
    ]
  });
  const f = TestBed.createComponent(cmp) as any;
  for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
  return f;
}
const flush = async (f: any) => {
  f.detectChanges();
  await f.whenStable();
  f.detectChanges();
};
const html = (f: any) => f.nativeElement as HTMLElement;

describe("ListTypeIcon : pictogramme selon le type de liste", () => {
  const expected: Record<string, string> = {
    CHRISTMAS: "tree",
    BIRTHDAY: "birthday-cake",
    WEDDING: "heart",
    LEAVING: "plane",
    SPECIAL_OCCASION: "magic",
    BIRTH: "baby",
    HOUSE_WARMING: "home",
    CEREMONY: "church",
    OTHER: "gift",
    INCONNU: "gift"
  };
  for (const [type, icon] of Object.entries(expected)) {
    it(`${type} -> ${icon}`, async () => {
      const f = mount(ListTypeIcon, { type });
      await flush(f);
      expect(html(f).querySelector("svg")!.getAttribute("data-icon")).toBe(
        icon
      );
    });
  }

  it("RETIREMENT affiche un pictogramme ; taille transmise comme classe", async () => {
    const f = mount(ListTypeIcon, { type: "RETIREMENT", size: "large" });
    await flush(f);
    expect(html(f).querySelector("svg")).not.toBeNull();
    expect(html(f).querySelector("span")!.classList.contains("large")).toBe(
      true
    );
  });
});

describe("PageFooterComponent", () => {
  it("affiche liens, crédits et version de build", async () => {
    const f = mount(PageFooterComponent, {});
    await flush(f);
    const links = Array.from(html(f).querySelectorAll("a")).map(a =>
      a.getAttribute("href")
    );
    expect(links).toContain("https://github.com/patou/liste-envies");
    expect(html(f).textContent).toContain("Patrice et Emmanuel");
    expect(
      html(f).querySelector(".build-info")!.textContent!.trim().length
    ).toBeGreaterThan(0);
  });
});

const wishlist = {
  name: "noel",
  title: "Noël en famille",
  type: "CHRISTMAS",
  description: "<p>Une <b>belle</b> liste</p>",
  picture: "img/noel.jpg",
  owner: true,
  owners: [{ name: "Marie", email: "m@x.fr" }, { email: "p@x.fr" }]
};

describe("WishListItemComponent (carte d'une liste sur l'accueil)", () => {
  it("titre, propriétaires (nom ou email), lien vers la liste, image, classe propriétaire", async () => {
    const f = mount(WishListItemComponent, { wishlist });
    await flush(f);
    const a = html(f).querySelector("a.wish-list-item") as HTMLAnchorElement;
    expect(a.getAttribute("href")).toBe("/noel");
    expect(a.classList.contains("owner")).toBe(true);
    expect(html(f).querySelector("h2")!.textContent!.trim()).toBe(
      "Noël en famille"
    );
    const owners = Array.from(html(f).querySelectorAll(".owners")).map(o =>
      o.textContent!.trim()
    );
    expect(owners).toEqual(["Marie", "p@x.fr"]);
    expect(
      (html(f).querySelector(".backgroundimg") as HTMLElement).style
        .backgroundImage
    ).toContain("/assets/thumb/img/noel.jpg");
    expect(html(f).querySelector("svg")).not.toBeNull();
  });

  it("liste active : pas de lien ; sans image : pas de fond", async () => {
    const f = mount(WishListItemComponent, {
      wishlist: { ...wishlist, picture: undefined },
      active: true
    });
    await flush(f);
    const a = html(f).querySelector("a.wish-list-item") as HTMLAnchorElement;
    expect(a.getAttribute("href")).toBeNull();
    expect(a.classList.contains("active")).toBe(true);
    expect(html(f).querySelector(".backgroundimg")).toBeNull();
  });

  it("badge de notifications : uniquement celles de cette liste, mis à jour en direct", async () => {
    const f = mount(WishListItemComponent, { wishlist });
    await flush(f);
    expect(html(f).querySelector(".notification-list")).toBeNull();
    const store = TestBed.inject(NotificationsStore);
    store.add([
      { date: 1, listId: "noel", unread: true },
      { date: 2, listId: "noel", unread: true },
      { date: 3, listId: "noel", unread: false },
      { date: 4, listId: "autre", unread: true }
    ] as any);
    await flush(f);
    expect(html(f).querySelector(".notification-list")).not.toBeNull();
    // seules les non lues de cette liste comptent (2 sur 3 pour « noel »)
    expect(
      html(f).querySelector(".mat-badge-content")!.textContent!.trim()
    ).toBe("2");
  });
});

describe("WishListNavItemComponent (liste dans le menu latéral)", () => {
  it("titre, image, lien, état actif, notifications de la liste", async () => {
    const f = mount(WishListNavItemComponent, { wishlist });
    await flush(f);
    expect(html(f).querySelector(".wishlist-title")!.textContent!.trim()).toBe(
      "Noël en famille"
    );
    expect(html(f).querySelector("img")!.getAttribute("src")).toBe(
      "/assets/thumb/img/noel.jpg"
    );
    expect(html(f).querySelectorAll("app-avatar").length).toBe(2);
    TestBed.inject(NotificationsStore).add([
      { date: 9, listId: "noel", unread: true },
      { date: 8, listId: "noel", unread: false }
    ] as any);
    await flush(f);
    expect(
      html(f).querySelector(".mat-badge-content")!.textContent!.trim()
    ).toBe("1");
  });

  it("liste active : classe active", async () => {
    const f = mount(WishListNavItemComponent, { wishlist, active: true });
    await flush(f);
    expect(
      html(f).querySelector("mat-list-item")!.classList.contains("active")
    ).toBe(true);
  });
});

describe("SideOfWishComponent (panier / archives / corbeille)", () => {
  const items = [
    {
      id: 1,
      label: "Vélo",
      listId: "noel",
      listTitle: "Noël",
      state: "ACTIVE",
      userGiven: true,
      date: 3
    },
    {
      id: 2,
      label: "Livre",
      listId: "noel",
      listTitle: "Noël",
      state: "ACTIVE",
      userGiven: false,
      date: 2
    },
    {
      id: 3,
      label: "Casque",
      listId: "anniv",
      listTitle: "Anniv",
      state: "ARCHIVED",
      date: 1
    },
    {
      id: 4,
      label: "Vieux",
      listId: "anniv",
      listTitle: "Anniv",
      state: "DELETED",
      date: 0
    }
  ];
  const labels = (f: any) =>
    Array.from(html(f).querySelectorAll("mat-panel-title")).map(e =>
      e.textContent!.trim()
    );

  async function forType(type: string) {
    const f = mount(SideOfWishComponent, { typeWish: type });
    TestBed.inject(MyWishStore).set(items as any);
    await flush(f);
    return f;
  }

  it("BASKET : seulement les envies actives que j'offre", async () => {
    expect(labels(await forType("BASKET"))).toEqual(["Vélo"]);
  });
  it("ARCHIVE : seulement les archivées", async () => {
    expect(labels(await forType("ARCHIVE"))).toEqual(["Casque"]);
  });
  it("TRASH : seulement les supprimées", async () => {
    expect(labels(await forType("TRASH"))).toEqual(["Vieux"]);
  });

  it("chaque envie a un lien vers sa liste ; trackBy par identifiant", async () => {
    const f = await forType("ARCHIVE");
    expect(html(f).textContent).toContain("Aller à la liste Anniv");
    expect(f.componentInstance.trackByFn(0, { id: 3 })).toBe(3);
  });
});
