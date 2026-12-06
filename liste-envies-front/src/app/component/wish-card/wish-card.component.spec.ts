import { ChangeDetectorRef } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { MatDialog } from "@angular/material/dialog";
import { of } from "rxjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WishListApiService } from "../../service/wish-list-api.service";
import { WishQuery } from "../../state/wishes/wish.query";
import { WishService } from "../../state/wishes/wish.service";
import { WishCardComponent } from "./wish-card.component";

describe("WishCardComponent (logique de la carte d'envie, sans rendu)", () => {
  const wishService = {
    give: vi.fn(),
    cancelGive: vi.fn(),
    archive: vi.fn(),
    remove: vi.fn(),
    comment: vi.fn(),
    update: vi.fn(),
    selectIsActive: vi.fn().mockReturnValue(of(true))
  };
  const dialog = { open: vi.fn() };
  const markForCheck = vi.fn();
  let cmp: WishCardComponent;
  const wish: any = { id: 7, listId: "noel", label: "Vélo" };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        WishCardComponent,
        { provide: MatDialog, useValue: dialog },
        { provide: WishListApiService, useValue: {} },
        { provide: WishQuery, useValue: {} },
        { provide: WishService, useValue: wishService },
        { provide: ChangeDetectorRef, useValue: { markForCheck } }
      ]
    });
    cmp = TestBed.inject(WishCardComponent);
  });

  it("couleur d'en-tête : offerte > déjà offerte > suggestion > par défaut", () => {
    expect(cmp.headerClass({ given: true } as any)).toBe("header-danger");
    expect(cmp.headerClass({ allreadyGiven: true } as any)).toBe("header-warning");
    expect(cmp.headerClass({ canSuggest: true, suggest: true } as any)).toBe("header-info");
    expect(cmp.headerClass({ canSuggest: true, suggest: false } as any)).toBe("header-success");
    expect(cmp.headerClass({} as any)).toBe("header-success");
  });

  it("actions : délèguent au WishService avec l'identifiant de l'envie", () => {
    cmp.give(wish);
    expect(wishService.give).toHaveBeenCalledWith(7, wish);
    cmp.cancelGive(wish);
    expect(wishService.cancelGive).toHaveBeenCalledWith(7, wish);
    cmp.archive(wish);
    expect(wishService.archive).toHaveBeenCalledWith(7, wish);
    cmp.remove(wish);
    expect(wishService.remove).toHaveBeenCalledWith(7, wish);
  });

  it("sendComment envoie le texte puis vide le champ", () => {
    cmp.addComment = "Super idée";
    cmp.sendComment("Super idée", wish);
    expect(wishService.comment).toHaveBeenCalledWith("noel", 7, { text: "Super idée", type: "PRIVATE" }, wish);
    expect(cmp.addComment).toBe("");
  });

  it("sendComment : visible par les bénéficiaires si la case est cochée, puis la case est décochée", () => {
    cmp.visibleParBeneficiaires = true;
    cmp.sendComment("Pour toi", wish);
    expect(wishService.comment).toHaveBeenCalledWith("noel", 7, { text: "Pour toi", type: "OWNER" }, wish);
    expect(cmp.visibleParBeneficiaires).toBe(false);
  });

  it("sendComment : audience « bénéficiaires seulement »", () => {
    cmp.chooseAudience("OWNERS");
    cmp.sendComment("Pour toi seul", wish);
    expect(wishService.comment).toHaveBeenCalledWith(
      "noel", 7, { text: "Pour toi seul", type: "PRIVATE", audience: "OWNERS" }, wish);
    expect(cmp.audienceChoice).toBe("DEFAULT");
  });

  it("sendComment : personnes choisies, refusé tant que personne n'est coché", () => {
    cmp.chooseAudience("SELECTED");
    cmp.sendComment("Entre nous", wish);
    expect(wishService.comment).not.toHaveBeenCalled();
    cmp.toggleRecipient("a@x.fr", true);
    cmp.toggleRecipient("b@x.fr", true);
    cmp.toggleRecipient("a@x.fr", false);
    cmp.sendComment("Entre nous", wish);
    expect(wishService.comment).toHaveBeenCalledWith(
      "noel", 7, { text: "Entre nous", type: "PRIVATE", audience: "SELECTED", recipients: ["b@x.fr"] }, wish);
    expect(cmp.selectedRecipients).toEqual([]);
  });

  it("répondre : envoie replyTo sans audience (le serveur la reprend), puis quitte le mode réponse", () => {
    cmp.chooseAudience("OWNERS");
    cmp.reply({ id: "c1", text: "Salut", audience: "SELECTED", viewerCount: 2 });
    cmp.sendComment("Re", wish);
    expect(wishService.comment).toHaveBeenCalledWith("noel", 7, { text: "Re", type: "PRIVATE", replyTo: "c1" }, wish);
    expect(cmp.replyingTo).toBeNull();
  });

  it("ceux qui offrent : refusé quand personne n'a offert", () => {
    cmp.chooseAudience("OFFERERS");
    expect(cmp.audienceInvalide()).toBe(true);
  });

  it("sendComment ignore un commentaire vide ou fait d'espaces", () => {
    cmp.sendComment("   ", wish);
    cmp.sendComment("", wish);
    expect(wishService.comment).not.toHaveBeenCalled();
  });

  it("édition : valider la boîte met à jour l'envie", () => {
    const edited = { id: 7, label: "Vélo bleu" };
    dialog.open.mockReturnValue({ afterClosed: () => of(edited) });
    cmp.editWish(wish);
    expect(dialog.open.mock.calls[0][1].data).toBe(wish);
    expect(wishService.update).toHaveBeenCalledWith(7, edited);
  });

  it("édition : annuler la boîte ne modifie rien et quitte le mode édition", () => {
    dialog.open.mockReturnValue({ afterClosed: () => of(undefined) });
    cmp.edit = true;
    cmp.editWish(wish);
    expect(wishService.update).not.toHaveBeenCalled();
    expect(cmp.edit).toBe(false);
  });

  it("changement de diapo : met à jour l'index et redessine", () => {
    cmp.onSlideChange({ detail: [{ activeIndex: 2 }] } as any);
    expect(cmp.index).toBe(2);
    expect(markForCheck).toHaveBeenCalled();
    cmp.onSlideChange({ detail: [] } as any);
    expect(cmp.index).toBe(2);
  });
});
