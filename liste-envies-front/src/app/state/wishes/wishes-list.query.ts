import { Injectable, inject } from "@angular/core";
import { Order, QueryConfig, QueryEntity } from "@akita-to-ngrx-signals/core";
import { WishesListStore, WishesListState } from "./wishes-list.store";
import { WishList } from "../../models/WishList";

@Injectable({
  providedIn: "root"
})
@QueryConfig({
  sortBy: "title",
  sortByOrder: Order.ASC
})
export class WishesListQuery extends QueryEntity<WishesListState> {
  protected store: WishesListStore;

  constructor() {
    const store = inject(WishesListStore);

    super(store);

    this.store = store;
  }
}
