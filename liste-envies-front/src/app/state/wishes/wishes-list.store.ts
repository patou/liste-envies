import { Injectable } from "@angular/core";
import {
  ActiveState,
  EntityState,
  EntityStore,
  StoreConfig
} from "@akita-to-ngrx-signals/core";
import { WishList } from "../../models/WishList";

export interface WishesListState extends EntityState<WishList>, ActiveState {}

@Injectable({ providedIn: "root" })
@StoreConfig({ name: "wishesList", idKey: "name" })
export class WishesListStore extends EntityStore<WishesListState, WishList> {
  constructor() {
    super();
  }
}
