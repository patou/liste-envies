import { Injectable, inject } from "@angular/core";
import {
  action,
  EntityDirtyCheckPlugin,
  ID,
  Order,
  transaction,
  withTransaction
} from "@datorama/akita";
import { WishState, WishStore } from "./wish.store";
import { WishListApiService } from "../../service/wish-list-api.service";
import { WishList } from "../../models/WishList";
import { WishComment, WishItem, WishItemState } from "../../models/WishItem";
import { Debounce, Throttle } from "lodash-decorators";
import { WishQuery } from "./wish.query";
import { empty, Observable, of } from "rxjs";
import { UserQuery } from "../app/user.query";
import {
  debounceTime,
  delay,
  filter,
  map,
  switchMap,
  take,
  tap
} from "rxjs/operators";
import { MatSnackBar } from "@angular/material/snack-bar";
import { AkitaFiltersPlugin } from "akita-filters-plugin";
import { WishesListStore } from "./wishes-list.store";
import { UserAPIService } from "../../service/user-api.service";
import { LoginPopUpService } from "../../service/login-pop-up.service";
import type { UserInfo } from "firebase/auth";

/** Premier nombre d'un prix saisi librement ; null s'il n'y en a pas. */
export function priceValue(price?: string | null): number | null {
  const m = /\d+(?:[.,]\d+)?/.exec((price ?? "").replace(/\s/g, ""));
  return m ? parseFloat(m[0].replace(",", ".")) : null;
}

/** Comparateur de prix : les envies sans prix restent en fin de liste, quel que soit le sens. */
export function priceComparator(order: Order) {
  const fn = (a: WishItem, b: WishItem) => {
    const pa = priceValue(a.price);
    const pb = priceValue(b.price);
    if (pa === null && pb === null) return 0;
    if (pa === null) return 1;
    if (pb === null) return -1;
    return order === Order.ASC ? pa - pb : pb - pa;
  };
  (fn as any).sortKey = "price";
  return fn;
}

@Injectable({ providedIn: "root" })
export class WishService extends AkitaFiltersPlugin<WishState> {
  private wishStore = inject(WishStore);
  private wishQuery: WishQuery;
  private wishListApiService = inject(WishListApiService);
  private userAPIService = inject(UserAPIService);
  private userQuery = inject(UserQuery);
  private snackBar = inject(MatSnackBar);
  private wishesListStore = inject(WishesListStore);
  private loginPopUp = inject(LoginPopUpService);

  private draft: EntityDirtyCheckPlugin<WishItem>;

  constructor() {
    const wishQuery = inject(WishQuery);

    // @ts-ignore todo correct error with this parameters typescript error
    super(wishQuery, { filtersStoreName: "WishFilters" });
    this.wishQuery = wishQuery;

    // @ts-ignore todo correct error with this parameters typescript error
    this.draft = new EntityDirtyCheckPlugin<WishItem>(this.wishQuery);
  }

  get(name: string, loading: boolean = true) {
    if (!this.wishQuery.isToOfferListLoaded()) {
      this.wishStore.setLoading(loading);
      this.wishListApiService
        .wishes(name)
        .pipe(
          withTransaction(wishes => {
            this.wishStore.setLoading(false);
            this.wishStore.upsertMany(wishes);
            this.wishStore.setLoadedToOffer();
            this.draft.destroy();
          })
        )
        .subscribe();
    }
    this.displayActive();
  }

  refreshList(type: string, listId: string) {
    this.wishStore.setReload();
    if (type === "toOffer") {
      this.get(listId, false);
    } else {
      this.getArchived(listId, false);
    }

    this.getWishListFullInfos(listId).subscribe();
  }

  displayActive() {
    this.setFilter({
      id: "status",
      hide: true,
      server: false,
      name: "actif",
      order: 1,
      predicate: wish => wish.state === WishItemState.ACTIVE
    });
  }

  getArchived(name: string, loading: boolean = true) {
    if (!this.wishQuery.isArchiveListLoaded()) {
      this.wishStore.setLoading(loading);
      this.wishListApiService
        .wishesArchived(name)
        .pipe(
          withTransaction(wishes => {
            this.wishStore.setLoading(false);
            this.wishStore.upsertMany(wishes);
            this.wishStore.setLoadedArchive();
            this.draft.destroy();
          })
        )
        .subscribe();
    }
    this.displayArchive();
  }

  displayArchive() {
    this.setFilter({
      id: "status",
      hide: true,
      server: false,
      name: "archived",
      order: 1,
      predicate: wish => wish.state === WishItemState.ARCHIVED
    });
  }

  @Throttle(400)
  getReceived(loading: boolean = true) {
    this.wishStore.setLoading(loading);
    this.userAPIService.archived("me").subscribe((wishes: WishItem[]) => {
      this.wishStore.setLoading(false);
      this.wishStore.set(wishes);
      this.draft.destroy();
    });
  }

  public getWishListFullInfos(name: string): Observable<WishList> {
    return this.wishListApiService.wishList(name).pipe(
      tap(fullList => {
        this.setWishList(fullList, true, true);
      })
    );
  }

  add(listId: string, wish: WishItem) {
    this.wishListApiService
      .createWish(listId, wish)
      .subscribe((newWish: WishItem) => {
        this.wishStore.add(newWish);
      });
  }

  update(id, wish: Partial<WishItem>) {
    if (this.isChanged(id, wish)) {
      this.subscribeAndUpdatedWish(
        id,
        this.wishListApiService.updateWish(wish.listId, id, wish)
      );
    }
  }

  @action("give wish")
  give(id, wishToGive: Partial<WishItem>) {
    this.userQuery
      .select(store => store.user)
      .pipe(
        take(1),
        switchMap(
          this.connectIfNotConnected(
            "Vous devez vous connecter ou créer un compte afin d'indiquer que vous souhaitez offrir cette envie"
          )
        )
      )
      .subscribe(user => {
        if (user) {
          const wish: Partial<WishItem> = {
            listId: wishToGive.listId,
            id,
            userGiven: true,
            given: true,
            userTake: wishToGive.userTake ? [...wishToGive.userTake] : []
          };

          wish.userTake.push({
            name: user.displayName
          });
          if (this.isChanged(id, wish)) {
            this.subscribeAndUpdatedWish(
              id,
              this.wishListApiService.give(wish.listId, id)
            );
          }
        }
      });
  }

  @action("cancel give")
  cancelGive(id: number, wishToCancel: Partial<WishItem>) {
    const userEmail = this.userQuery.getValue().user?.email;
    const userTakeFiltered = (wishToCancel.userTake || []).filter(
      ut => ut.email !== userEmail
    );
    const wish: Partial<WishItem> = {
      listId: wishToCancel.listId,
      id,
      userGiven: false,
      given: userTakeFiltered.length > 0,
      userTake: userTakeFiltered
    };
    if (this.isChanged(id, wish)) {
      this.subscribeAndUpdatedWish(
        id,
        this.wishListApiService.cancelGive(wishToCancel.listId, id)
      );
    }
  }

  @action("delete wish")
  remove(id, wish: Partial<WishItem>) {
    this.wishListApiService.delete(wish.listId, id).subscribe(() => {
      this.wishStore.remove(id);
    });
  }

  @action("archive wish")
  archive(id, wish: Partial<WishItem>) {
    this.wishListApiService.archive(wish.listId, id).subscribe(() => {
      this.wishStore.remove(id);
    });
  }

  @action("add comment")
  comment(listId: string, id: number, comment: WishComment, wish: WishItem) {
    this.userQuery
      .select(store => store.user)
      .pipe(
        take(1),
        switchMap(
          this.connectIfNotConnected(
            "Vous devez vous connecter ou créer un compte afin de pouvoir écrire un commentaire"
          )
        )
      )
      .subscribe(user => {
        if (user) {
          const newWish = { ...wish };
          const temporaryComment = {
            date: new Date().getUTCSeconds().toString(),
            from: {
              name: user.displayName,
              email: user.email,
              picture: user.photoURL
            },
            ...comment
          };
          newWish.comments = wish.comments ? [...wish.comments] : [];
          newWish.comments.push(temporaryComment);
          if (this.isChanged(id, newWish)) {
            this.subscribeAndUpdatedWish(
              id,
              this.wishListApiService.comment(listId, id, comment)
            );
          }
        }
      });
  }

  private connectIfNotConnected(message: string) {
    return (user: UserInfo): Observable<UserInfo> => {
      if (user === null) {
        return this.loginPopUp.openLoginPopUp(message);
      }
      return of(user);
    };
  }

  @action("set wishlist")
  @transaction()
  setWishList(wishList: WishList, initialSet: boolean, isFull: boolean) {
    if (!wishList.demo) this.wishesListStore.upsert(wishList.name, wishList);

    this.wishStore.update({
      wishList: { ...wishList }
    });
    if (initialSet) {
      this.wishStore.update({
        wishList: { ...wishList },
        ui: { loaded: { full: isFull, toOffer: false, archive: false } }
      });
    } else {
      this.wishStore.setLoadedToFull(isFull);
    }
  }

  selectIsActive(id: ID): Observable<boolean> {
    return this.wishQuery.selectIsActive(id);
  }

  setOrderBy(by: any, order: string | "+" | "-") {
    const ordre = order === "+" ? Order.ASC : Order.DESC;
    this.setSortBy({
      // Le prix est un texte libre ("14,99 €", "Entre 10 et 20 €") : tri sur le premier nombre.
      sortBy: by === "price" ? priceComparator(ordre) : by,
      sortByOrder: ordre
    });
  }

  getSort(): string | null {
    const sortValue = this.getSortValue();
    if (!sortValue) return "+date";
    const order: string = sortValue.sortByOrder === Order.ASC ? "+" : "-";
    if (typeof sortValue.sortBy === "function") {
      return order + ((sortValue.sortBy as any).sortKey ?? "date");
    }
    return sortValue.sortBy ? order + sortValue.sortBy.toString() : "+date";
  }

  setLoading(loading: boolean = true) {
    this.wishStore.setLoading(loading);
  }

  resetWishes() {
    this.wishStore.reset();
  }

  private isChanged(id, wish: Partial<WishItem>) {
    this.draft.setHead(id);
    wish.draft = true;
    this.wishStore.update(id, wish);
    return true;
  }

  private subscribeAndUpdatedWish(id, observer: Observable<WishItem>) {
    return observer.subscribe(
      (wishUpdated: WishItem) => {
        wishUpdated.draft = false;
        this.wishStore.update(id, wishUpdated);
        this.draft.setHead(id);
      },
      error => {
        this.draft.reset(id);
        this.wishStore.setError(error);
        this.snackBar.open("Erreur lors la mise à jour de l'envie");
      }
    );
  }
}
