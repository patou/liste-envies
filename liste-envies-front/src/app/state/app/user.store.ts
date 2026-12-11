import { Injectable } from "@angular/core";
import { Store, StoreConfig } from "@akita-to-ngrx-signals/core";
import type { User, UserInfo } from "firebase/auth";

export interface UserState {
  user: UserInfo;
  token: string;
}

export function createInitialState(): UserState {
  return {
    user: null,
    token: ""
  };
}

@Injectable({ providedIn: "root" })
@StoreConfig({ name: "user" })
export class UserStore extends Store<UserState> {
  constructor() {
    super(createInitialState());
  }
}
