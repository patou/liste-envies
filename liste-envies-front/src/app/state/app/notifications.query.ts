import { Injectable, inject } from "@angular/core";
import { Order, QueryConfig, QueryEntity } from "@akita-to-ngrx-signals/core";
import { NotificationsStore, NotificationsState } from "./notifications.store";
import { Observable } from "rxjs";
import { map } from "rxjs/operators";
import { Notification } from "./notification.model";

@Injectable({
  providedIn: "root"
})
@QueryConfig({
  sortBy: "date",
  sortByOrder: Order.DESC
})
export class NotificationsQuery extends QueryEntity<
  NotificationsState,
  Notification
> {
  protected store: NotificationsStore;

  constructor() {
    const store = inject(NotificationsStore);

    super(store);

    this.store = store;
  }

  /** Nombre de notifications non lues (pastille de la cloche). */
  selectUnreadCount(): Observable<number> {
    return this.selectAll().pipe(
      map(list => list.filter(n => n.unread).length)
    );
  }

  /** Nombre de notifications non lues d'une liste (pastille des listes). */
  selectUnreadCountByList(listId: string): Observable<number> {
    return this.selectAll().pipe(
      map(list => list.filter(n => n.unread && n.listId === listId).length)
    );
  }
}
