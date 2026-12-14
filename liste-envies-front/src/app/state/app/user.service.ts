import { Injectable, inject } from "@angular/core";
import { createInitialState, UserStore } from "./user.store";
import type { UserInfo } from "firebase/auth";
import { UserAPIService } from "../../service/user-api.service";
import { UserQuery } from "./user.query";
import { EMPTY, timer, Observable } from "rxjs";
import { catchError, concatMap } from "rxjs/operators";
import { Subscription } from "rxjs";
import { NotificationsService } from "./notifications.service";
import { Notification } from "./notification.model";
import { resetStores } from "@datorama/akita";
import { MyWishService } from "../wishes/my-wish/my-wish.service";
import { Router } from "@angular/router";

@Injectable({ providedIn: "root" })
export class UserService {
  private userStore = inject(UserStore);
  private userQuery = inject(UserQuery);
  private api = inject(UserAPIService);
  private notificationService = inject(NotificationsService);
  private myWishService = inject(MyWishService);
  private router = inject(Router);

  private pollingNotifications$: Observable<Notification[]>;
  private pollingNotificationsSubscription$: Subscription;

  async login(user: UserInfo, token) {
    if (this.userQuery.getValue()?.user?.email !== user.email) this.notificationService.reset();
    this.pollingNotificationsSubscription$?.unsubscribe();
    const updateUser = this.userStore.update({ user, token });
    await this.pollingNotifications();
    setTimeout(() => this.myWishService.loadAll(), 2000);
    return updateUser;
  }

  logout() {
    this.notificationService.terminerSession();
    this.notificationService.reset();
    resetStores();
    this.userStore.update(createInitialState());
    if (this.pollingNotificationsSubscription$) {
      this.pollingNotificationsSubscription$.unsubscribe();
    }
    this.router.navigate(["/"]);
  }

  private getNotifications() {
    if (!this.isFirstCache()) {
      const snapshot = this.userQuery.getValue();

      if (snapshot && snapshot.user && snapshot.user.email) {
        if (document.visibilityState === "visible") this.notificationService.reprendreSession();
        return this.api.notifications(snapshot.user.email).pipe(catchError(() => EMPTY));
      }
    }
    return EMPTY;
  }

  private pollingNotifications() {
    let isFirst = true;
    return new Promise<void>(resolve => {
      this.pollingNotifications$ = timer(800, 30000).pipe(
        concatMap<any, Observable<Notification[]>>(() =>
          this.getNotifications()
        )
      );
      this.pollingNotificationsSubscription$ =
        this.pollingNotifications$.subscribe(
          (notifications: Notification[]) => {
            if (isFirst) {
              isFirst = false;
              resolve();
            }
            this.notificationService.add(notifications);
          }
        );
    });
  }

  isFirstCache(): boolean {
    return this.userQuery.getHasCache();
  }
}
