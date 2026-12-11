import { Injectable, inject } from "@angular/core";
import { Order, QueryConfig, QueryEntity } from "@akita-to-ngrx-signals/core";
import { DemoStore, DemoState } from "./demo.store";
import { WishItem } from "../../../models/WishItem";

@Injectable({
  providedIn: "root"
})
@QueryConfig({
  sortBy: "date",
  sortByOrder: Order.DESC
})
export class DemoQuery extends QueryEntity<DemoState> {
  protected store: DemoStore;

  constructor() {
    const store = inject(DemoStore);

    super(store);

    this.store = store;
  }
}
