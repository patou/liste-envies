import { Injectable, inject } from "@angular/core";
import { Query } from "@datorama/akita";
import { UserState, UserStore } from "./user.store";

@Injectable({ providedIn: "root" })
export class UserQuery extends Query<UserState> {
  protected store: UserStore;

  constructor() {
    const store = inject(UserStore);

    super(store);

    this.store = store;
  }
}
