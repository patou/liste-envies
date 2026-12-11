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
import { BehaviorSubject, of } from "rxjs";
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
import { LatinizePipe } from "../../shared/pipes/latinize.pipe";
import { MatMomentDateModule } from "@angular/material-moment-adapter";
import { AddUpdateListComponent } from "./add-update-list.component";

describe("AddUpdateListComponent : rendu réel du formulaire (API simulée, aucune écriture réelle)", () => {
  const queryParams = new BehaviorSubject<any>({});
  const navigate = vi.fn();
  let fixture: any;
  let http: HttpTestingController;
  // Détection de changements stricte : plus aucune erreur tolérée (l'ancien défaut `reading 'name'` est corrigé).
  const detect = () => fixture.detectChanges();
  const stepper = () =>
    fixture.debugElement.query(By.directive(MatStepper))
      .componentInstance as MatStepper;
  const root = () => fixture.nativeElement as HTMLElement;
  const input = (name: string) =>
    root().querySelector(
      `input[formcontrolname="${name}"]`
    ) as HTMLInputElement;
  const type = (el: HTMLInputElement, value: string) => {
    el.value = value;
    el.dispatchEvent(new Event("input"));
    detect();
  };
  const button = (text: string) =>
    Array.from(root().querySelectorAll("button")).find(b =>
      b.textContent!.includes(text)
    ) as HTMLButtonElement | undefined;

  // Contournement de fixture (pas un comportement testé) : l'aperçu embarque <app-list> qui contient
  // un <nav mat-tab-nav-bar> sans [tabPanel] (erreur Material en mode développement uniquement,
  // déjà présente avec Material 21 sur develop). Un panneau factice évite l'exception.
  const original = MatTabNav.prototype.ngAfterViewInit;

  beforeEach(async () => {
    MatTabNav.prototype.ngAfterViewInit = function (this: any) {
      this.tabPanel = this.tabPanel || { id: "stub-panel", _activeTabId: null };
      return original.call(this);
    };
    akitaConfig({ resettable: true });
    vi.clearAllMocks();
    queryParams.next({});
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
          useValue: { queryParams, snapshot: { params: {}, url: [] } }
        },
        { provide: AuthService, useValue: { user: of(null) } }, // doublure (auth réelle testée ailleurs)
        {
          provide: ColorManagementService,
          useValue: { setColorFromUrl: vi.fn(), applyDefaultColor: vi.fn() }
        }, // doublure (global tinycolor)
        { provide: MatDialog, useValue: { open: vi.fn() } },
        { provide: MatSnackBar, useValue: { open: vi.fn() } },
        { provide: LoginPopUpService, useValue: { openLoginPopUp: vi.fn() } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(UserStore).update({
      user: { email: "moi@x.fr", displayName: "Moi" } as any
    });
    vi.spyOn(TestBed.inject(Router), "navigate").mockImplementation(navigate);
    fixture = TestBed.createComponent(AddUpdateListComponent);
    detect();
    await fixture.whenStable();
    detect();
  });

  it("étape 1 : titre saisi -> nom d'URL déduit dans le champ et dans le formulaire", () => {
    type(input("title"), "Fête d'été");
    expect(input("name").value).toBe("fete_d'ete");
    expect(fixture.componentInstance.wishListFormGroup.get("title").value).toBe(
      "Fête d'été"
    );
  });

  it("nom d'URL invalide : le champ est marqué invalide (ng-invalid) dans le DOM", () => {
    type(input("title"), "Noël");
    type(input("name"), "Nom Invalide 1");
    input("name").dispatchEvent(new Event("blur"));
    detect();
    expect(fixture.componentInstance.wishListFormGroup.get("name").valid).toBe(
      false
    );
    expect(input("name").classList.contains("ng-invalid")).toBe(true);
    // Non-régression : le nom invalide bloque « Suivant » et « Créer », et un message d'erreur est affiché.
    expect(root().querySelector("mat-error")!.textContent).toContain(
      "minuscules"
    );
    expect(button("Suivant")!.disabled).toBe(true);
    type(input("name"), "nom_valide-2026");
    expect(fixture.componentInstance.wishListFormGroup.get("name").valid).toBe(
      true
    );
    expect(root().querySelector("mat-error")).toBeNull();
    expect(button("Suivant")!.disabled).toBe(false);
  });

  it("nom d'URL invalide : l'étape ne change pas au clic sur « Suivant » et la création est impossible", async () => {
    type(input("title"), "Noël");
    type(input("name"), "Nom Invalide");
    button("Suivant")!.click();
    detect();
    await fixture.whenStable();
    detect();
    expect(stepper().selectedIndex).toBe(0);
    stepper().selectedIndex = 2;
    detect();
    const create = Array.from(root().querySelectorAll("button")).find(b =>
      /Créer/.test(b.textContent!)
    ) as HTMLButtonElement;
    expect(create.disabled).toBe(true);
    create.click();
    http.expectNone(r => r.method === "POST");
  });

  it("titre avec un caractère interdit : l'erreur du nom déduit s'affiche sans avoir touché le champ", () => {
    type(input("title"), "Noël 2026 !");
    expect(input("name").value).toBe("noel_2026_!");
    expect(root().querySelector("mat-error")!.textContent).toContain(
      "minuscules"
    );
    expect(button("Suivant")!.disabled).toBe(true);
  });

  it("titre vide : « Suivant » est bloqué", () => {
    expect(button("Suivant")!.disabled).toBe(true);
  });

  it("éditeur de description : Quill est initialisé dès l'ouverture de la page de création", async () => {
    await fixture.whenStable();
    // Quill s'initialise de façon asynchrone, hors du suivi de stabilité (sans zone.js).
    await vi.waitFor(() => {
      detect();
      expect(
        root().querySelector("app-html-editor .ql-container")
      ).toBeTruthy();
    });
    expect(root().querySelector("app-html-editor .ql-container")).toBeTruthy();
    expect(root().querySelector("app-html-editor .ql-editor")).toBeTruthy();
  });

  it("navigation : titre + nom valides -> étape suivante accessible", async () => {
    type(input("title"), "Noël");
    button("Suivant")!.click();
    detect();
    await fixture.whenStable();
    detect();
    expect(stepper().selectedIndex).toBe(1);
  });

  it("création de bout en bout : envoi POST /api/list/<nom> avec le formulaire, puis redirection", async () => {
    type(input("title"), "Noël");
    for (let i = 0; i < 2; i++) {
      button("Suivant")!.click();
      detect();
      await fixture.whenStable();
      detect();
    }
    const create = Array.from(root().querySelectorAll("button")).find(b =>
      /Créer/.test(b.textContent!)
    ) as HTMLButtonElement;
    expect(create).toBeTruthy();
    create.click();
    await fixture.whenStable();
    const req = http.expectOne(
      r => r.method === "POST" && /\/list\/noel$/.test(r.url)
    );
    expect(req.request.body.title).toBe("Noël");
    expect(req.request.body.name).toBe("noel");
    expect(req.request.body.privacy).toBe("PRIVATE");
    expect(req.request.body.owners[0].email).toBe("moi@x.fr");
    req.flush({ ...req.request.body });
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith(["/", "noel"]);
    http.verify();
  });

  it("arrivée depuis 'liste inexistante' : le nom demandé pré-remplit titre et nom d'URL", async () => {
    queryParams.next({ name: "Anniv Léa" });
    detect();
    expect(input("title").value).toBe("Anniv Léa");
    expect(input("name").value).toBe("anniv_lea");
  });

  afterEach(() => {
    MatTabNav.prototype.ngAfterViewInit = original;
  });
});
