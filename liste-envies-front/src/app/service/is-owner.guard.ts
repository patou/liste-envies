import { Injectable, inject } from "@angular/core";
import {
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  Router,
  UrlTree
} from "@angular/router";
import { Observable } from "rxjs";
import { AuthService } from "./auth.service";
import { map, take } from "rxjs/operators";
import type { User } from "firebase/auth";
import { WishesListQuery } from "../state/wishes/wishes-list.query";
import { filterNil } from "@akita-to-ngrx-signals/core";
import { WishList } from "../models/WishList";

@Injectable({
  providedIn: "root"
})
export class IsOwnerGuard {
  private wishListQuery = inject(WishesListQuery);
  private router = inject(Router);

  canActivate(
    next: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): Observable<boolean | UrlTree> | UrlTree {
    if (!next.params.listId) {
      return this.router.parseUrl("/");
    }
    return this.wishListQuery.selectEntity(next.params.listId).pipe(
      filterNil,
      take(1),
      map<WishList, boolean | UrlTree>(wishList =>
        wishList.owner ? true : this.router.parseUrl(`/${next.params.listId}`)
      )
    );
  }
}
