import { Injectable, inject } from "@angular/core";
import { ID } from "@akita-to-ngrx-signals/core";
import { DEMO_WISHES } from "./demo-wishes.e2e";
import { DemoStore } from "./demo.store";
import { WishItem } from "../../../models/WishItem";
import { WishList } from "../../../models/WishList";
import { getDemoWishesForPrivacy } from "./demo-privacy";

@Injectable({ providedIn: "root" })
export class DemoService {
  private demoStore = inject(DemoStore);

  private readonly defaultWishs = DEMO_WISHES;

  get() {}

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

  public getWishForPrivacy(
    privacy: "PRIVATE" | "OPEN" | "PUBLIC",
    user: "OWNER" | "REGISTRER" | "PUBLIC" = "OWNER",
    forceAnonymous: boolean = false
  ) {
    return getDemoWishesForPrivacy(this.defaultWishs, privacy, user, forceAnonymous);
  }
}
