import {
  Component,
  OnDestroy,
  OnInit,
  inject,
  ChangeDetectionStrategy
} from "@angular/core";
import { WishList } from "../../models/WishList";
import type { User } from "firebase/auth";
import { AuthService } from "../../service/auth.service";
import { WishesListQuery } from "../../state/wishes/wishes-list.query";
import { ColorManagementService } from "../../service/color-management.service";
import { Observable } from "rxjs";
import {
  BreakpointObserver,
  Breakpoints,
  BreakpointState
} from "@angular/cdk/layout";
import { UntilDestroy, untilDestroyed } from "@ngneat/until-destroy";
import { map } from "rxjs/operators";
import { LoginPopUpService } from "../../service/login-pop-up.service";
import { WishesListService } from "../../state/wishes/wishes-list.service";
import { MatCard } from "@angular/material/card";
import { MatAnchor, MatButton, MatFabButton } from "@angular/material/button";
import { RouterLink } from "@angular/router";
import { MatDivider } from "@angular/material/list";
import { MatIcon } from "@angular/material/icon";
import { MatTooltip } from "@angular/material/tooltip";
import { MatGridList, MatGridTile } from "@angular/material/grid-list";
import { WishListItemComponent } from "../../shared/wish-list-item/wish-list-item.component";
import { MatProgressSpinner } from "@angular/material/progress-spinner";
import { AsyncPipe } from "@angular/common";

@UntilDestroy()
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: "app-home",
  templateUrl: "./home.component.html",
  styleUrls: ["./home.component.scss"],
  imports: [
    MatCard,
    MatAnchor,
    RouterLink,
    MatDivider,
    MatButton,
    MatIcon,
    MatFabButton,
    MatTooltip,
    MatGridList,
    MatGridTile,
    WishListItemComponent,
    MatProgressSpinner,
    AsyncPipe
  ]
})
export class HomeComponent implements OnInit, OnDestroy {
  private wishesListQuery = inject(WishesListQuery);
  private wishesListService = inject(WishesListService);
  private breakpointObserver = inject(BreakpointObserver);
  private auth = inject(AuthService);
  private colorManagementService = inject(ColorManagementService);
  private loginPopUp = inject(LoginPopUpService);

  public userAuth: Observable<User | null>;

  private list$: Observable<WishList[]>;
  public loading$: Observable<boolean>;
  public column$: Observable<number>;

  constructor() {
    this.column$ = this.breakpointObserver
      .observe([
        Breakpoints.Small,
        Breakpoints.Medium,
        Breakpoints.Large,
        Breakpoints.XLarge
      ])
      .pipe(
        untilDestroyed(this),
        map((result: BreakpointState) => {
          const breakpoints = result.breakpoints;
          if (breakpoints[Breakpoints.XLarge]) {
            return 4;
          }
          if (breakpoints[Breakpoints.Large]) {
            return 3;
          }
          if (breakpoints[Breakpoints.Medium]) {
            return 2;
          }
          if (breakpoints[Breakpoints.Small]) {
            return 1;
          }
        })
      );
  }

  ngOnInit() {
    this.colorManagementService.applyDefaultColor();
    this.userAuth = this.auth.user;
    this.list$ = this.wishesListQuery.selectAll();
    this.loading$ = this.wishesListQuery.selectLoading();

    this.wishesListService.getWishListsIfNotLoaded();
  }

  connect() {
    this.loginPopUp.openLoginPopUp().subscribe(result => {});
  }

  ngOnDestroy(): void {}
}
