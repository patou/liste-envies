import { Injectable, inject } from "@angular/core";
import { ID } from "@datorama/akita";
import { DemoStore } from "./demo.store";
import { WishItem } from "../../../models/WishItem";
import { WishList } from "../../../models/WishList";

@Injectable({ providedIn: "root" })
export class DemoService {
  private demoStore = inject(DemoStore);

  add(demos: WishItem[]) {
    this.demoStore.add(demos);
  }

  update(demos: WishItem[]) {
    this.demoStore.set(demos);
  }

  remove(id: ID) {
    this.demoStore.remove(id);
  }

  setWishList(wishList: WishList) {
    this.demoStore.update({ wishList });
  }

  /** Simule la lecture des exemples, sans jamais lire les envies réelles de la liste. */
  public getWishForPrivacy(
    exemples: readonly WishItem[],
    privacy: "PRIVATE" | "OPEN" | "PUBLIC",
    user: "OWNER" | "REGISTRER" | "LOGGED" | "PUBLIC" = "OWNER",
    forceAnonymous = false
  ): WishItem[] {
    if ((user === "PUBLIC" && privacy !== "PUBLIC") || (user === "LOGGED" && privacy === "PRIVATE")) return [];

    const owner = user === "OWNER";
    const membre = user === "REGISTRER";
    const anonyme = user === "PUBLIC" || (user === "LOGGED" && privacy === "OPEN")
      || (owner && (forceAnonymous || privacy === "OPEN"));
    const cache = owner && privacy === "PRIVATE" && !forceAnonymous;
    return exemples.filter(wish => !(wish.suggest && (anonyme || cache))).map(wish => ({
      ...wish,
      canEdit: owner,
      canParticipate: !owner && user !== "PUBLIC" && !wish.allreadyGiven,
      canComment: owner || membre,
      canSuggest: membre,
      userTake: cache ? [] : anonyme && wish.userTake?.length ? [{ name: "anonyme" }] : wish.userTake,
      userGiven: membre && wish.userGiven,
      given: cache ? !!wish.allreadyGiven : wish.given,
      comments: wish.comments?.filter(comment => {
        if (comment.type === "PUBLIC") return true;
        if (anonyme) return false;
        if (owner) return comment.type === "ALL" || comment.type === "OWNERS";
        return membre && (comment.type === "ALL" || comment.type === "PARTICIPANTS"
          || (comment.type === "OFFERS" && wish.userGiven));
      }) ?? []
    }));
  }
}
