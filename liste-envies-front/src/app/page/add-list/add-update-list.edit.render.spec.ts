import "../../testing/dom-polyfills";
import { provideHttpClient } from "@angular/common/http";
import {
  HttpTestingController,
  provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { ActivatedRoute, provideRouter, Router } from "@angular/router";
import { akitaConfig } from "@akita-to-ngrx-signals/core";
import { of } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MatDialog } from "@angular/material/dialog";
import { MatSnackBar } from "@angular/material/snack-bar";
import { By } from "@angular/platform-browser";
import { MatStepper } from "@angular/material/stepper";
import { MatTabNav } from "@angular/material/tabs";
import { AuthService } from "../../service/auth.service";
import { ColorManagementService } from "../../service/color-management.service";
import { LoginPopUpService } from "../../service/login-pop-up.service";
import { UserAPIService } from "../../service/user-api.service";
import { WishListApiService } from "../../service/wish-list-api.service";
import { UserStore } from "../../state/app/user.store";
import { WishesListStore } from "../../state/wishes/wishes-list.store";
import { LatinizePipe } from "../../shared/pipes/latinize.pipe";
import { MatMomentDateModule } from "@angular/material-moment-adapter";
import { AddUpdateListComponent } from "./add-update-list.component";

describe("AddUpdateListComponent : rendu réel en ÉDITION d'une liste existante (API simulée)", () => {
  const navigate = vi.fn();
  let fixture: any;
  let http: HttpTestingController;
  const root = () => fixture.nativeElement as HTMLElement;
  const button = (text: string) =>
    Array.from(root().querySelectorAll("button")).find(b =>
      b.textContent!.includes(text)
    ) as HTMLButtonElement | undefined;
  // Défaut préexistant toléré (voir add-update-list.render.spec : list.name non gardé dans l'aperçu)
  // Détection de changements stricte : plus aucune erreur tolérée (l'ancien défaut `reading 'name'` est corrigé).
  const detect = () => fixture.detectChanges();
  // Contournement de fixture : tabPanel factice (erreur Material dev-only, idem Material 21)
  const original = MatTabNav.prototype.ngAfterViewInit;

  const summary = {
    name: "noel",
    title: "Noël en famille",
    type: "CHRISTMAS",
    privacy: "PRIVATE",
    description: "desc",
    picture: "",
    date: "",
    owners: [],
    users: null,
    forceAnonymous: false
  };
  const owner = { email: "moi@x.fr", name: "Moi", type: "OWNER" };
  const friend = { email: "ami@x.fr", name: "Ami", type: "READER" };

  beforeEach(async () => {
    MatTabNav.prototype.ngAfterViewInit = function (this: any) {
      this.tabPanel = this.tabPanel || { id: "stub-panel", _activeTabId: null };
      return original.call(this);
    };
    akitaConfig({ resettable: true });
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [
        AddUpdateListComponent,
        NoopAnimationsModule,
        MatMomentDateModule
      ],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        WishListApiService,
        UserAPIService,
        LatinizePipe,
        {
          provide: ActivatedRoute,
          useValue: {
            queryParams: of({}),
            snapshot: { params: { listId: "noel" }, url: [] }
          }
        },
        { provide: AuthService, useValue: { user: of(null) } },
        {
          provide: ColorManagementService,
          useValue: { setColorFromUrl: vi.fn(), applyDefaultColor: vi.fn() }
        },
        { provide: MatDialog, useValue: { open: vi.fn() } },
        { provide: MatSnackBar, useValue: { open: vi.fn() } },
        { provide: LoginPopUpService, useValue: { openLoginPopUp: vi.fn() } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(UserStore).update({
      user: { email: "moi@x.fr", displayName: "Moi" } as any
    });
    const store = TestBed.inject(WishesListStore);
    store.set([summary] as any);
    store.setActive("noel");
    vi.spyOn(TestBed.inject(Router), "navigate").mockImplementation(navigate);
    fixture = TestBed.createComponent(AddUpdateListComponent);
    detect();
    await fixture.whenStable();
    detect();
  });

  afterEach(() => {
    MatTabNav.prototype.ngAfterViewInit = original;
  });

  it("préremplit le formulaire avec la liste active, titre « Editer », nom d'URL en lecture seule", () => {
    expect(root().querySelector("h1")!.textContent).toContain(
      "Editer : Noël en famille"
    );
    const title = root().querySelector(
      'input[formcontrolname="title"]'
    ) as HTMLInputElement;
    const name = root().querySelector(
      'input[formcontrolname="name"]'
    ) as HTMLInputElement;
    expect(title.value).toBe("Noël en famille");
    expect(name.value).toBe("noel");
    expect(name.readOnly).toBe(true);
    expect(button("Mettre à jour la liste")).toBeTruthy();
  });

  it("mise à jour : charge d'abord le détail (membres), puis POST en conservant les partages (pas d'effacement)", async () => {
    button("Mettre à jour la liste")!.click();
    await fixture.whenStable();
    const get = http.expectOne(
      r => r.method === "GET" && /\/list\/noel$/.test(r.url)
    );
    get.flush({ ...summary, users: [owner, friend], owners: [owner] });
    await fixture.whenStable();
    const post = http.expectOne(
      r => r.method === "POST" && /\/list\/noel$/.test(r.url)
    );
    expect(post.request.body.title).toBe("Noël en famille");
    expect(post.request.body.users.map((u: any) => u.email).sort()).toEqual([
      "ami@x.fr",
      "moi@x.fr"
    ]);
    expect(post.request.body.owners.map((u: any) => u.email)).toEqual([
      "moi@x.fr"
    ]);
    post.flush({ ...summary, users: [owner, friend] });
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith(["/", "noel"]);
    http.verify();
  });

  it("renommage : le titre saisi n'est pas écrasé par le détail chargé au moment de la mise à jour", async () => {
    const title = root().querySelector(
      'input[formcontrolname="title"]'
    ) as HTMLInputElement;
    title.value = "Noël chez Camille";
    title.dispatchEvent(new Event("input"));
    detect();
    button("Mettre à jour la liste")!.click();
    await fixture.whenStable();
    http
      .expectOne(r => r.method === "GET" && /\/list\/noel$/.test(r.url))
      .flush({ ...summary, users: [owner, friend], owners: [owner] });
    await fixture.whenStable();
    const post = http.expectOne(
      r => r.method === "POST" && /\/list\/noel$/.test(r.url)
    );
    expect(post.request.body.title).toBe("Noël chez Camille");
    post.flush({
      ...summary,
      title: "Noël chez Camille",
      users: [owner, friend]
    });
    await fixture.whenStable();
    http.verify();
  });

  it("échec du chargement du détail : aucun POST (ne risque pas d'effacer les partages), bouton réactivé", async () => {
    button("Mettre à jour la liste")!.click();
    await fixture.whenStable();
    http
      .expectOne(r => r.method === "GET" && /\/list\/noel$/.test(r.url))
      .flush("err", { status: 500, statusText: "Server Error" });
    await fixture.whenStable();
    http.expectNone(r => r.method === "POST");
    expect(fixture.componentInstance.sending()).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });
});
