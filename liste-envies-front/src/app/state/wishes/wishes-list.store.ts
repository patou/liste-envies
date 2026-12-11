import { Injectable } from "@angular/core";
import {
  ID,
  EntityState,
  EntityStore,
  StoreConfig
} from "@akita-to-ngrx-signals/core";
import { WishList } from "../../models/WishList";

export interface WishesListState extends EntityState<WishList> {
  active: ID | null;
}

@Injectable({ providedIn: "root" })
@StoreConfig({ name: "wishesList", idKey: "name" })
export class WishesListStore extends EntityStore<WishesListState, WishList> {
  constructor() {
    super();
  }
}
