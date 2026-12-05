import { provideHttpClient } from "@angular/common/http";
import { provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { MatSnackBar } from "@angular/material/snack-bar";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { firstValueFrom } from "rxjs";
import { beforeEach, describe, expect, it } from "vitest";
import { UserAPIService } from "../../service/user-api.service";
import { WishListApiService } from "../../service/wish-list-api.service";
import { LoginPopUpService } from "../../service/login-pop-up.service";
import { WishService } from "../../state/wishes/wish.service";
import { WishStore } from "../../state/wishes/wish.store";
import { WishFiltersFormComponent } from "./wish-filters-form.component";

describe("WishFiltersFormComponent (filtres et tri sur les vraies envies du store)", () => {
  let fixture: any;
  let cmp: WishFiltersFormComponent;
  let wishService: WishService;

  const visible = async () =>
    ((await firstValueFrom(wishService.selectAllByFilters({} as any))) as any[]).map(w => w.id);

  beforeEach(() => {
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
      { id: 1, label: "Vélo bleu", state: "ACTIVE", given: false, date: 3, comments: [] },
      { id: 2, label: "Livre", state: "ACTIVE", given: true, date: 1, comments: [{ text: "ok" }] },
      { id: 3, label: "Casque", state: "ACTIVE", given: false, suggest: true, date: 2, comments: [{ text: "ok" }] }
    ] as any);
    fixture = TestBed.createComponent(WishFiltersFormComponent);
    cmp = fixture.componentInstance;
    fixture.detectChanges();
  });

  it("sans filtre : toutes les envies, tri par défaut +date", async () => {
    expect((await visible()).sort()).toEqual([1, 2, 3]);
    expect(cmp.filtersForm.value.sort).toBe("+date");
  });

  it("type « à offrir » : exclut les envies déjà offertes ; « all » retire le filtre", async () => {
    cmp.filtersForm.controls.type.setValue("to_give");
    expect((await visible()).sort()).toEqual([1, 3]);
    cmp.filtersForm.controls.type.setValue("given");
    expect(await visible()).toEqual([2]);
    cmp.filtersForm.controls.type.setValue("suggest");
    expect(await visible()).toEqual([3]);
    cmp.filtersForm.controls.type.setValue("all");
    expect((await visible()).length).toBe(3);
  });

  it("filtre « avec commentaires » : coche et retrait par la pastille", async () => {
    cmp.filtersForm.controls.comment.setValue(["comment"]);
    expect((await visible()).sort()).toEqual([2, 3]);
    cmp.removeFilter("comment");
    expect(cmp.filtersForm.controls.comment.value).toEqual([]);
    expect((await visible()).length).toBe(3);
  });

  it("recherche : filtre par texte puis vide retire le filtre", async () => {
    cmp.filtersForm.controls.search.setValue("Vélo");
    expect(await visible()).toEqual([1]);
    cmp.filtersForm.controls.search.setValue("Livre");
    expect(await visible()).toEqual([2]);
    cmp.filtersForm.controls.search.setValue("");
    expect((await visible()).length).toBe(3);
  });

  it("recherche : filtre dès la saisie dans le champ, sans attendre la perte du focus", async () => {
    const input: HTMLInputElement = fixture.nativeElement.querySelector(
      'input[formControlName="search"]'
    );
    input.value = "vélo";
    input.dispatchEvent(new Event("input"));
    expect(await visible()).toEqual([1]);
    input.value = "";
    input.dispatchEvent(new Event("input"));
    expect((await visible()).length).toBe(3);
  });

  it("tri : change l'ordre et l'état du service", async () => {
    cmp.filtersForm.controls.sort.setValue("-date");
    expect(wishService.getSort()).toBe("-date");
    expect(await visible()).toEqual([1, 3, 2]);
    cmp.filtersForm.controls.sort.setValue("+date");
    expect(await visible()).toEqual([2, 3, 1]);
  });

  it("les filtres actifs sont exposés pour les pastilles", async () => {
    cmp.filtersForm.controls.type.setValue("given");
    const filters = await firstValueFrom(cmp.filters);
    expect(filters.some((f: any) => f.id === "type" && f.name === "Envies offertes")).toBe(true);
  });

  it("DOM : la recherche est présente dans le formulaire rendu", () => {
    expect(fixture.nativeElement.querySelector("input")).toBeTruthy();
  });
});
