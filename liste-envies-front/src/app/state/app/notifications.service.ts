import { Injectable, inject } from "@angular/core";
import { ID } from "@akita-to-ngrx-signals/core";
import { HttpClient } from "@angular/common/http";
import { NotificationsStore } from "./notifications.store";
import { Notification } from "./notification.model";
import { WishListApiService } from "../../service/wish-list-api.service";
import { NotificationsQuery } from "./notifications.query";
import { UserAPIService } from "../../service/user-api.service";
import { UserQuery } from "./user.query";

@Injectable({ providedIn: "root" })
export class NotificationsService {
  private notificationsStore = inject(NotificationsStore);
  private notificationsQuery = inject(NotificationsQuery);
  private api = inject(UserAPIService);
  private userQuery = inject(UserQuery);

  add(notification: Notification[]) {
    if (this.notificationsQuery.getHasCache()) {
      this.notificationsStore.setLoading(false);
    }

    // upsert : une notification déjà connue prend l'état lu / non lu renvoyé par le serveur
    this.notificationsStore.upsertMany(notification);
  }

  /**
   * Marque comme lues toutes les notifications actuellement connues (jusqu'à la plus récente) : la pastille
   * retombe tout de suite, le serveur mémorise le curseur de lecture.
   */
  markAllSeen() {
    const unread = this.notificationsQuery.getAll().filter(n => n.unread);
    if (unread.length === 0) return;
    const upTo = Math.max(...unread.map(n => +new Date(n.date)));
    this.notificationsStore.update(
      n => !!n.unread && +new Date(n.date) <= upTo,
      { unread: false }
    );
    const email = this.userQuery.getValue()?.user?.email;
    if (email) {
      this.api.notificationsSeen(email, upTo).subscribe({ error: () => {} });
    }
  }

  /**
   * Consulter une liste marque lues ses notifications, pas celles des autres listes : la pastille ne tient
   * plus compte de cette liste et le serveur mémorise un curseur propre à la liste.
   */
  markListSeen(listId: string) {
    if (!listId) return;
    const unread = this.notificationsQuery
      .getAll()
      .filter(n => n.unread && n.listId === listId);
    if (unread.length === 0) return;
    const upTo = Math.max(...unread.map(n => +new Date(n.date)));
    this.notificationsStore.update(
      n => !!n.unread && n.listId === listId && +new Date(n.date) <= upTo,
      { unread: false }
    );
    const email = this.userQuery.getValue()?.user?.email;
    if (email) {
      this.api
        .notificationsSeen(email, upTo, listId)
        .subscribe({ error: () => {} });
    }
  }

  update(id, notification: Partial<Notification>) {
    this.notificationsStore.update(id, notification);
  }

  remove(id: ID) {
    this.notificationsStore.remove(id);
  }

  reset() {
    this.notificationsStore.setLoading(true);
    this.notificationsStore.reset();
  }
}
