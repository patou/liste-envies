import { ChangeDetectorRef } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { MatDialog } from "@angular/material/dialog";
import { of } from "rxjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WishListApiService } from "../../service/wish-list-api.service";
import { WishQuery } from "../../state/wishes/wish.query";
import { WishService } from "../../state/wishes/wish.service";
import { audienceCourante, WishCardComponent } from "./wish-card.component";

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
    expect(wishService.comment).toHaveBeenCalledWith("noel", 7, { text: "Super idée", type: "PARTICIPANTS" }, wish);
    expect(cmp.addComment).toBe("");
  });

  it("sendComment d'un bénéficiaire : jamais « juste les membres », membres et bénéficiaires par défaut", () => {
    const beneficiaire: any = { ...wish, canComment: true, canParticipate: false };
    cmp.audienceCommentaire = "PARTICIPANTS";
    cmp.sendComment("Merci", beneficiaire);
    expect(wishService.comment).toHaveBeenLastCalledWith("noel", 7, { text: "Merci", type: "ALL" }, beneficiaire);
    cmp.audienceCommentaire = "OWNERS";
    cmp.sendComment("Entre nous", beneficiaire);
    expect(wishService.comment).toHaveBeenLastCalledWith("noel", 7, { text: "Entre nous", type: "OWNERS" }, beneficiaire);
  });

  it("sendComment : envoie l'audience choisie, puis revient à « juste les membres »", () => {
    cmp.audienceCommentaire = "OWNERS";
    cmp.sendComment("Entre owners", wish);
    expect(wishService.comment).toHaveBeenCalledWith("noel", 7, { text: "Entre owners", type: "OWNERS" }, wish);
    expect(cmp.audienceCommentaire).toBeNull();
    cmp.audienceCommentaire = "ALL";
    cmp.sendComment("Pour toi", wish);
    expect(wishService.comment).toHaveBeenCalledWith("noel", 7, { text: "Pour toi", type: "ALL" }, wish);
  });

  it("sendComment : OFFERS envoyé par qui offre, sinon retombe sur « juste les membres »", () => {
    const offrant: any = { ...wish, canComment: true, canParticipate: true, userGiven: true };
    cmp.audienceCommentaire = "OFFERS";
    cmp.sendComment("Entre offrants", offrant);
    expect(wishService.comment).toHaveBeenLastCalledWith("noel", 7, { text: "Entre offrants", type: "OFFERS" }, offrant);
    const pasOffrant: any = { ...wish, canComment: true, canParticipate: true, userGiven: false };
    cmp.audienceCommentaire = "OFFERS";
    cmp.sendComment("Intrus", pasOffrant);
    expect(wishService.comment).toHaveBeenLastCalledWith("noel", 7, { text: "Intrus", type: "PARTICIPANTS" }, pasOffrant);
    expect(cmp.libelleAudience("OFFERS")).toBe("ceux qui offrent");
  });

  it("répondre : envoie replyTo et le type du parent, puis quitte le mode réponse", () => {
    cmp.audienceCommentaire = "ALL";
    cmp.reply({ id: "c1", text: "<p>Salut</p>", type: "OWNERS" });
    expect(cmp.aideCommentaire()).toContain("uniquement des bénéficiaires");
    cmp.sendComment("Re", wish);
    expect(wishService.comment).toHaveBeenCalledWith("noel", 7, { text: "Re", type: "OWNERS", replyTo: "c1" }, wish);
    expect(cmp.replyingTo).toBeNull();
    expect(cmp.audienceCommentaire).toBeNull();
  });

  it("répondre : annuler quitte le mode réponse ; pas de bouton sans identifiant", () => {
    cmp.reply({ id: "c1", text: "x" });
    cmp.cancelReply();
    expect(cmp.replyingTo).toBeNull();
    expect(cmp.canReply({ text: "ancien commentaire sans id" })).toBe(false);
  });

  it("citation : extrait du texte du parent sans balises, tronqué", () => {
    expect(cmp.extrait({ text: "<p>Bonjour <b>tout</b> le monde</p>" })).toBe("Bonjour tout le monde");
    expect(cmp.extrait({ text: "a".repeat(100) }, 10)).toBe("aaaaaaaaa…");
    expect(cmp.extrait(undefined)).toBe("");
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

  it("comprend les anciens noms d'audience (PRIVATE, OWNER) des commentaires déjà enregistrés", () => {
    expect(audienceCourante("PRIVATE")).toBe("PARTICIPANTS");
    expect(audienceCourante("OWNER")).toBe("ALL");
    expect(audienceCourante("OWNERS")).toBe("OWNERS");
    expect(audienceCourante(undefined)).toBeUndefined();
    expect(cmp.libelleAudience("OWNER")).toBe("membres et bénéficiaires");
    expect(cmp.libelleAudience("PRIVATE")).toBe("membres");
    expect(cmp.libelleAudience("ALL")).toBe("membres et bénéficiaires");
    expect(cmp.libelleAudience("PARTICIPANTS")).toBe("membres");
  });
});
