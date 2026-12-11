import "../../testing/dom-polyfills";
import { provideHttpClient } from "@angular/common/http";
import {
  HttpTestingController,
  provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { MatDialog } from "@angular/material/dialog";
import { MatSnackBar } from "@angular/material/snack-bar";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { provideRouter, Router } from "@angular/router";
import { akitaConfig } from "@akita-to-ngrx-signals/core";
import { of } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DemoService } from "../../state/wishes/demo/demo.service";
import { UserStore } from "../../state/app/user.store";
import { WishStore } from "../../state/wishes/wish.store";
import { LoginPopUpService } from "../../service/login-pop-up.service";
import { WishListApiService } from "../../service/wish-list-api.service";
import { UserAPIService } from "../../service/user-api.service";
import { AuthService } from "../../service/auth.service";
import { ColorManagementService } from "../../service/color-management.service";
import { MatTabNav } from "@angular/material/tabs";
import { ListComponent } from "./list.component";

describe("ListComponent : rendu réel avec entrées Angular (setInput) et stores réels", () => {
  const dialog = { open: vi.fn() };
  const snack = { open: vi.fn() };
  let fixture: any;
  const el = () => fixture.nativeElement as HTMLElement;
  const text = () => el().textContent!.replace(/\s+/g, " ");

  function setup() {
    akitaConfig({ resettable: true });
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [ListComponent, NoopAnimationsModule],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        WishListApiService,
        UserAPIService,
        { provide: AuthService, useValue: { user: of(null) } }, // doublure : l'auth réelle est testée dans auth.service.spec
        {
          provide: ColorManagementService,
          useValue: { setColorFromUrl: vi.fn(), applyDefaultColor: vi.fn() }
        }, // doublure : dépend du global tinycolor chargé par script
        { provide: MatDialog, useValue: dialog },
        { provide: MatSnackBar, useValue: snack },
        {
          provide: LoginPopUpService,
          useValue: { openLoginPopUp: () => of(null) }
        }
      ]
    });
  }

  // Constat (pas un correctif) : list.component.html utilise <nav mat-tab-nav-bar> sans [tabPanel].
  // Material (21 sur develop comme 22) lève alors "A mat-tab-nav-panel must be specified" en mode
  // développement uniquement (ngDevMode) ; absent en production. On fournit ici un panneau factice
  // pour pouvoir rendre la page sans désactiver les autres contrôles du mode développement.
  const original = MatTabNav.prototype.ngAfterViewInit;
  beforeEach(() => {
    MatTabNav.prototype.ngAfterViewInit = function (this: any) {
      this.tabPanel = this.tabPanel || { id: "stub-panel", _activeTabId: null };
      return original.call(this);
    };
    setup();
  });
  afterEach(() => {
    MatTabNav.prototype.ngAfterViewInit = original;
  });

  it("mode démo : titre, propriétaires, envies démo affichées ; pas de menu d'administration", async () => {
    const demo = TestBed.inject(DemoService);
    demo.update(demo.getWishForPrivacy("OPEN", "REGISTRER"));
    fixture = TestBed.createComponent(ListComponent);
    fixture.componentRef.setInput("demo", true);
    fixture.componentRef.setInput("list", {
      name: "noel",
      title: "Cadeaux de Noël",
      type: "OPEN",
      owner: true,
      owners: [{ name: "Marie", email: "m@x.fr" }]
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain("Cadeaux de Noël");
    expect(text()).toContain("Marie");
    expect(el().querySelector(".menu-admin-list-button")).toBeNull();
    expect(el().querySelector(".icon-edit")).toBeNull();
    expect(el().querySelectorAll("app-wish-card").length).toBeGreaterThan(0);
    expect(text()).toContain("vol hélicoptère");
    // aperçu : fond et couleurs mis à jour via ngOnChanges (entrée réelle), sans store de liste
    expect(
      (el().querySelector(".page-background") as HTMLElement).style
        .backgroundImage
    ).toContain("assets/img/default.jpg");
    expect(
      TestBed.inject(ColorManagementService).setColorFromUrl
    ).toHaveBeenCalledWith("assets/img/default.jpg");
  });

  it("mode réel propriétaire : titre depuis le store, bouton d'administration et édition visibles", async () => {
    const store = TestBed.inject(WishStore);
    store.update({
      wishList: {
        name: "noel",
        title: "Liste réelle",
        type: "OPEN",
        owner: true,
        owners: []
      } as any
    });
    store.set([
      { id: 1, label: "Vélo bleu", listId: "noel", state: "ACTIVE", date: 1 }
    ] as any);
    fixture = TestBed.createComponent(ListComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain("Liste réelle");
    expect(el().querySelector(".menu-admin-list-button")).not.toBeNull();
    expect(el().querySelector(".icon-edit")).not.toBeNull();
    expect(text()).toContain("Vélo bleu");
  });

  it("mode réel visiteur (non propriétaire) : pas de menu d'administration", async () => {
    const store = TestBed.inject(WishStore);
    store.update({
      wishList: {
        name: "noel",
        title: "Liste d'un autre",
        type: "OPEN",
        owner: false
      } as any
    });
    store.set([] as any);
    fixture = TestBed.createComponent(ListComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain("Liste d'un autre");
    expect(el().querySelector(".menu-admin-list-button")).toBeNull();
  });

  it("rechargement de la liste (chargement puis nouveau titre dans le store) : le rendu suit", async () => {
    const store = TestBed.inject(WishStore);
    store.update({
      wishList: {
        name: "noel",
        title: "Avant",
        type: "OPEN",
        owner: false
      } as any
    });
    fixture = TestBed.createComponent(ListComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain("Avant");
    // Comme un rechargement réel : le store passe par l'état "chargement" (c'est ce qui
    // déclenche le rendu dans ce composant OnPush, déjà OnPush sur develop).
    store.setLoading(true);
    store.update({
      wishList: {
        name: "noel",
        title: "Après",
        type: "OPEN",
        owner: false
      } as any
    });
    store.setLoading(false);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain("Après");
  });
});
