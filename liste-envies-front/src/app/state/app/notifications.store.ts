import { Injectable } from "@angular/core";
import {
  EntityState,
  EntityStore,
  StoreConfig
} from "@akita-to-ngrx-signals/core";
import { Notification } from "./notification.model";

export interface NotificationsState extends EntityState<Notification> {}

@Injectable({ providedIn: "root" })
@StoreConfig({ name: "notifications", idKey: "date" })
export class NotificationsStore extends EntityStore<
  NotificationsState,
  Notification
> {
  constructor() {
    super();
  }
}
