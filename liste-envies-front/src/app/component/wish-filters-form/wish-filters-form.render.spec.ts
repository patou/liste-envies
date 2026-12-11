import "../../testing/dom-polyfills";
import { provideHttpClient } from "@angular/common/http";
import { provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { MatSnackBar } from "@angular/material/snack-bar";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { akitaConfig } from "@akita-to-ngrx-signals/core";
import { firstValueFrom } from "rxjs";
import { beforeEach, describe, expect, it } from "vitest";
import { LoginPopUpService } from "../../service/login-pop-up.service";
import { UserAPIService } from "../../service/user-api.service";
import { WishListApiService } from "../../service/wish-list-api.service";
import { WishService } from "../../state/wishes/wish.service";
import { WishStore } from "../../state/wishes/wish.store";
import { WishFiltersFormComponent } from "./wish-filters-form.component";

describe("WishFiltersFormComponent : interactions DOM (boutons, recherche, puces) sur les vraies envies du store", () => {
  let fixture: any;
  let wishService: WishService;
  const root = () => fixture.nativeElement as HTMLElement;
  const ids = async () =>
    ((await firstValueFrom(wishService.selectAllByFilters({} as any))) as any[])
      .map(w => w.id)
      .sort();
  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const toggle = (label: string) =>
    Array.from(root().querySelectorAll("mat-button-toggle button")).find(b =>
      b.textContent!.includes(label)
    ) as HTMLButtonElement;
  const chips = () =>
    Array.from(root().querySelectorAll("mat-chip-option")).map(c =>
      c.textContent!.replace(/\s+/g, " ").trim()
    );

  beforeEach(async () => {
    akitaConfig({ resettable: true });
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [WishFiltersFormComponent, NoopAnimationsModule],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        WishListApiService,
        UserAPIService,
        { provide: MatSnackBar, useValue: { open: () => {} } },
        { provide: LoginPopUpService, useValue: {} }
      ]
    });
    wishService = TestBed.inject(WishService);
    TestBed.inject(WishStore).set([
      {
        id: 1,
        label: "Vélo bleu",
        state: "ACTIVE",
        given: false,
        date: 3,
        comments: []
      },
      {
        id: 2,
        label: "Livre",
        state: "ACTIVE",
        given: true,
        date: 1,
        comments: [{ text: "ok" }]
      },
      {
        id: 3,
        label: "Casque",
        state: "ACTIVE",
        given: false,
        suggest: true,
        date: 2,
        comments: [{ text: "ok" }]
      }
    ] as any);
    fixture = TestBed.createComponent(WishFiltersFormComponent);
    await settle();
  });

  it("clic sur « Offert » : seules les envies offertes restent et une puce l'indique", async () => {
    toggle("Offert").click();
    await settle();
    expect(await ids()).toEqual([2]);
    expect(chips()).toEqual(
      expect.arrayContaining([expect.stringContaining("Envies offertes")])
    );
  });

  it("clic sur « A offrir » puis « Tous » : filtre appliqué puis retiré, puce disparue", async () => {
    toggle("A offrir").click();
    await settle();
    expect(await ids()).toEqual([1, 3]);
    expect(chips().length).toBe(1);
    toggle("Tous").click();
    await settle();
    expect(await ids()).toEqual([1, 2, 3]);
    expect(chips().length).toBe(0);
  });

  it("« Suggestions » et « Commentaires » se combinent", async () => {
    toggle("Suggestions").click();
    toggle("Commentaires").click();
    await settle();
    expect(await ids()).toEqual([3]);
    expect(chips().length).toBe(2);
    toggle("Commentaires").click();
    await settle();
    expect(await ids()).toEqual([3]);
    expect(chips().length).toBe(1);
  });

  it("recherche saisie (appliquée à la sortie du champ) : filtre par mot-clé, vidée : filtre retiré", async () => {
    const input = root().querySelector("input") as HTMLInputElement;
    input.value = "vélo";
    input.dispatchEvent(new Event("input"));
    input.dispatchEvent(new Event("blur"));
    await settle();
    expect(await ids()).toEqual([1]);
    expect(chips().join(" ")).toContain("vélo");
    input.value = "";
    input.dispatchEvent(new Event("input"));
    input.dispatchEvent(new Event("blur"));
    await settle();
    expect(await ids()).toEqual([1, 2, 3]);
    expect(chips().length).toBe(0);
  });

  it("clic sur la croix d'une puce : le filtre est retiré du store", async () => {
    toggle("Offert").click();
    await settle();
    (
      root().querySelector(
        "mat-chip-option mat-icon[matChipRemove]"
      ) as HTMLElement
    ).click();
    await settle();
    expect(await ids()).toEqual([1, 2, 3]);
    expect(chips().length).toBe(0);
  });
});
