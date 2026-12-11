import { WishListApiService } from "../../service/wish-list-api.service";
import { ChangeDetectorRef } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { UntypedFormBuilder } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { BehaviorSubject, of } from "rxjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LatinizePipe } from "../../shared/pipes/latinize.pipe";
import { DemoService } from "../../state/wishes/demo/demo.service";
import { UserStore } from "../../state/app/user.store";
import { WishService } from "../../state/wishes/wish.service";
import { WishesListService } from "../../state/wishes/wishes-list.service";
import { WishesListStore } from "../../state/wishes/wishes-list.store";
import { AddUpdateListComponent } from "./add-update-list.component";

describe("AddUpdateListComponent (logique du formulaire, sans rendu)", () => {
  const router = { navigate: vi.fn() };
  const demo = { update: vi.fn(), getWishForPrivacy: vi.fn().mockReturnValue([]) };
  const lists = { createOrReplace: vi.fn() };
  const wishes = { getWishListFullInfos: vi.fn() };
  const queryParams = new BehaviorSubject<any>({});
  let cmp: AddUpdateListComponent;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        AddUpdateListComponent,
        UntypedFormBuilder,
        { provide: ChangeDetectorRef, useValue: { markForCheck: vi.fn() } },
        LatinizePipe,
        { provide: DemoService, useValue: demo },
        { provide: WishListApiService, useValue: { previewWishes: () => of([]) } },
        { provide: WishService, useValue: wishes },
        { provide: WishesListService, useValue: lists },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: { queryParams } }
      ]
    });
    cmp = TestBed.inject(AddUpdateListComponent);
  });

  it("création : formulaire valide seulement avec titre et nom d'URL conformes", () => {
    cmp.ngOnInit();
    const f = cmp.wishListFormGroup;
    expect(cmp.edit()).toBe(false);
    expect(f.valid).toBe(false);
    f.patchValue({ title: "Noël", name: "noel" });
    expect(f.valid).toBe(true);
    f.patchValue({ name: "Nom Invalide 1" });
    expect(f.get("name")!.valid).toBe(false);
  });

  it("création : le nom d'URL est déduit du titre (minuscule, sans accent, _)", () => {
    cmp.ngOnInit();
    cmp.wishListFormGroup.get("title")!.setValue("Fête d'été 2");
    expect(cmp.wishListFormGroup.get("name")!.value).toBe("fete_d'ete_2");
  });

  it("le nom d'URL n'est plus recalculé une fois modifié par l'utilisateur", () => {
    cmp.ngOnInit();
    const name = cmp.wishListFormGroup.get("name")!;
    name.setValue("mon_url");
    name.markAsTouched();
    cmp.wishListFormGroup.get("title")!.setValue("Autre titre");
    expect(name.value).toBe("mon_url");
  });

  it("le propriétaire connecté est ajouté aux membres", () => {
    TestBed.inject(UserStore).update({
      user: { email: "me@x.fr", displayName: "Moi" } as any
    });
    cmp.ngOnInit();
    const users = cmp.wishListFormGroup.get("users")!.value;
    expect(users.some((u: any) => u.email === "me@x.fr" && u.type === "OWNER")).toBe(true);
  });

  it("changement des membres : owners est recalculé", () => {
    cmp.ngOnInit();
    cmp.wishListFormGroup.get("users")!.setValue([
      { email: "a@x.fr", type: "OWNER" },
      { email: "b@x.fr", type: "SHARED" }
    ]);
    expect(cmp.wishListFormGroup.get("owners")!.value).toEqual([
      { email: "a@x.fr", type: "OWNER" }
    ]);
  });

  it("changer la confidentialité met à jour l'aperçu démo", () => {
    cmp.ngOnInit();
    demo.update.mockClear();
    cmp.wishListFormGroup.get("privacy")!.setValue("PUBLIC");
    expect(demo.getWishForPrivacy).toHaveBeenCalledWith([], "PUBLIC", "OWNER", false);
    expect(demo.update).toHaveBeenCalled();
  });

  it("onChangePreview change le mode d'aperçu", () => {
    cmp.ngOnInit();
    cmp.onChangePreview("PUBLIC");
    expect(cmp.previewAs).toBe("PUBLIC");
  });

  it("selectImg renseigne l'image", () => {
    cmp.ngOnInit();
    cmp.selectImg({ picture: "img.png" });
    expect(cmp.wishListFormGroup.get("picture")!.value).toBe("img.png");
  });

  it("paramètre d'URL ?name= pré-remplit titre et nom", () => {
    queryParams.next({ name: "Mon Anniv" });
    cmp.ngOnInit();
    expect(cmp.wishListFormGroup.get("title")!.value).toBe("Mon Anniv");
    expect(cmp.wishListFormGroup.get("name")!.value).toBe("mon_anniv");
    queryParams.next({});
  });

  it("enregistrer une nouvelle liste appelle createOrReplace puis ouvre la liste", () => {
    lists.createOrReplace.mockReturnValue(of({ name: "noel", users: [] }));
    cmp.ngOnInit();
    cmp.wishListFormGroup.patchValue({ title: "Noël", name: "noel" });
    cmp.createorUpdateList();
    expect(lists.createOrReplace).toHaveBeenCalledTimes(1);
    expect(lists.createOrReplace.mock.calls[0][0].name).toBe("noel");
    expect(router.navigate).toHaveBeenCalledWith(["/", "noel"]);
  });

  it("mode édition : liste active chargée dans le formulaire", () => {
    const store = TestBed.inject(WishesListStore);
    store.set([{ name: "noel", title: "Noël", users: [], privacy: "OPEN" }] as any);
    store.setActive("noel");
    cmp.ngOnInit();
    expect(cmp.edit()).toBe(true);
    expect(cmp.wishListFormGroup.get("title")!.value).toBe("Noël");
    expect(cmp.wishListFormGroup.get("privacy")!.value).toBe("OPEN");
  });
});
