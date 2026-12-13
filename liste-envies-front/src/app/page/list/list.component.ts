import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  HostListener,
  effect,
  input,
  model,
  inject,
  signal,
  untracked
} from "@angular/core";

import { WishListApiService } from "../../service/wish-list-api.service";
import { combineLatest, Observable } from "rxjs";
import { WishList } from "../../models/WishList";
import { WishItem } from "../../models/WishItem";
import {
  ActivatedRoute,
  Router,
  RouterLink,
  RouterLinkActive
} from "@angular/router";
import { AuthService } from "../../service/auth.service";
import type { User } from "firebase/auth";
import { WishEditComponent } from "../../component/wish-edit/wish-edit.component";
import { MatDialog } from "@angular/material/dialog";
import { MatSnackBar } from "@angular/material/snack-bar";
import { WishQuery } from "../../state/wishes/wish.query";
import {
  distinct,
  distinctUntilChanged,
  distinctUntilKeyChanged,
  map,
  skip,
  tap
} from "rxjs/operators";
import { WishService } from "../../state/wishes/wish.service";
import { DemoService } from "../../state/wishes/demo/demo.service";
import { DemoQuery } from "../../state/wishes/demo/demo.query";
import { NotificationsService } from "../../state/app/notifications.service";
import { UntilDestroy, untilDestroyed } from "@ngneat/until-destroy";
import { ColorManagementService } from "../../service/color-management.service";
import { WishesListService } from "../../state/wishes/wishes-list.service";
import { BreakpointObserver, Breakpoints } from "@angular/cdk/layout";
import { MatMenu, MatMenuItem, MatMenuTrigger } from "@angular/material/menu";
import { MatIcon } from "@angular/material/icon";
import { MatTooltip } from "@angular/material/tooltip";
import {
  MatExpansionPanel,
  MatExpansionPanelHeader,
  MatExpansionPanelTitle,
  MatExpansionPanelActionRow
} from "@angular/material/expansion";
import { ListTypeIcon } from "../../shared/list-type-icon/list-type-icon.component";
import {
  MatCardAvatar,
  MatCard,
  MatCardHeader,
  MatCardTitle,
  MatCardSubtitle,
  MatCardContent
} from "@angular/material/card";
import {
  MatIconAnchor,
  MatIconButton,
  MatFabButton
} from "@angular/material/button";
import { AvatarComponent } from "../../shared/avatar/avatar.component";
import { ReadMoreComponent } from "../../shared/read-more/read-more.component";
import { WishFiltersFormComponent } from "../../component/wish-filters-form/wish-filters-form.component";
import { MatTabNav, MatTabLink } from "@angular/material/tabs";
import { MatBadge } from "@angular/material/badge";
import { ListOfWishComponent } from "../../component/list-of-wish/list-of-wish.component";
import { MatProgressSpinner } from "@angular/material/progress-spinner";
import { AsyncPipe } from "@angular/common";
import { MomentModule } from "ngx-moment";

@UntilDestroy()
@Component({
  selector: "app-list",
  templateUrl: "./list.component.html",
  styleUrls: ["./list.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatMenu,
    MatMenuItem,
    RouterLink,
    MatIcon,
    MatTooltip,
    MatExpansionPanel,
    MatExpansionPanelHeader,
    MatExpansionPanelTitle,
    ListTypeIcon,
    MatCardAvatar,
    MatIconAnchor,
    AvatarComponent,
    MatIconButton,
    MatMenuTrigger,
    MatCard,
    MatCardHeader,
    MatCardTitle,
    MatCardSubtitle,
    MatCardContent,
    ReadMoreComponent,
    MatExpansionPanelActionRow,
    WishFiltersFormComponent,
    MatTabNav,
    MatTabLink,
    RouterLinkActive,
    MatBadge,
    ListOfWishComponent,
    MatProgressSpinner,
    MatFabButton,
    AsyncPipe,
    MomentModule
  ]
})
export class ListComponent implements OnInit {
  private wishService = inject(WishService);
  private wishListApiService = inject(WishListApiService);
  private demoWishService = inject(DemoService);
  private demoWishQuery = inject(DemoQuery);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private auth = inject(AuthService);
  dialog = inject(MatDialog);
  private wishQuery = inject(WishQuery);
  private wishesListService = inject(WishesListService);
  private colorManagementService = inject(ColorManagementService);
  private notificationsService = inject(NotificationsService);
  private snackBar = inject(MatSnackBar);
  private breakpointObserver = inject(BreakpointObserver);


  whishList$: Observable<WishList>;

  loading$: Observable<boolean>;

  backgroundImage: string;

  // Liste reçue en entrée (aperçu en édition de liste) ; en affichage normal elle est
  // remplacée par la liste du store Akita (model : modifiable, écrasée si l'entrée change).
  readonly list = model<WishList>();

  readonly items = input<Observable<WishItem[]>>(undefined);

  readonly demo = input(false);

  public userAuth: Observable<User | null>;
  expandedHeader: Observable<boolean> = this.breakpointObserver
    .observe(Breakpoints.Handset)
    .pipe(map(result => !result.matches));

  public headerOpened: boolean;

  /** Envie ciblée par un lien de notification (?envie=), défilée à l'écran dans la liste. */
  readonly envieAOuvrir = signal<number | null>(null);

  ngOnInit() {
    this.userAuth = this.auth.user;

    this.route.queryParamMap.pipe(untilDestroyed(this)).subscribe(q => {
      const envie = q.get("envie");
      const id = envie ? parseInt(envie, 10) : null;
      this.envieAOuvrir.set(id !== null && !isNaN(id) ? id : null);
    });

    if (this.demo()) {
      this.loading$ = this.demoWishQuery.selectLoading();

      return;
    }
    // if no demo, do the following

    this.whishList$ = this.wishQuery.selectWish();
    this.whishList$
      .pipe(
        distinct(),
        tap(wishList => {
          this.list.set(wishList);
        })
      )
      .subscribe(() => {
        let backgroundImageTemp = this.listBackgroundImg();
        if (backgroundImageTemp !== this.backgroundImage) {
          this.backgroundImage = backgroundImageTemp;
          this.colorManagementService.setColorFromUrl(this.getUrlImage());
        }
      });

    this.loading$ = this.wishQuery.selectLoading();

    combineLatest([this.route.params, this.whishList$, this.loading$, this.notificationsService.chargement()]).pipe(
      map(([params, liste, loading, notificationsLoading]) => !loading && !notificationsLoading && liste?.name === params["listId"] ? liste.name : undefined),
      distinctUntilChanged(),
      untilDestroyed(this)
    ).subscribe(listId => { this.listeChargee = listId; this.lireListeVisible(); });

    this.userAuth.pipe(skip(1), untilDestroyed(this)).subscribe(value => {
      if (value) {
        this.refreshList();
      }
    });
  }

  private listeChargee?: string;
  private lectureListe?: string;

  @HostListener("document:visibilitychange")
  lireListeVisible() {
    // Onglet masqué : la prochaine visibilité refera une lecture (notifications arrivées entre-temps).
    if (!this.listeChargee || document.visibilityState !== "visible") { this.lectureListe = undefined; return; }
    if (this.lectureListe !== this.listeChargee) {
      this.lectureListe = this.listeChargee;
      this.notificationsService.markListSeen(this.listeChargee);
    }
  }

  public refreshList() {
    if (this.demo() || this.list()?.demo) return;
    this.wishService.refreshList(
      this.route.snapshot.url.join(""),
      this.route.snapshot.params["listId"]
    );
  }

  addWish() {
    if (this.demo() || this.list()?.demo) return;

    this.dialog
      .open(WishEditComponent, {
        width: "auto",
        height: "auto",
        maxHeight: "90%",
        maxWidth: "100%",
        panelClass: "matDialogContent"
      })
      .afterClosed()
      .subscribe((result: WishItem) => {
        if (result) {
          this.wishService.add(this.route.snapshot.params["listId"], result);
        }
      });
  }

  constructor() {
    // Aperçu (édition de liste) : pas de store Akita, on ne met à jour que le fond et
    // les couleurs à chaque nouvel objet reçu en entrée.
    effect(() => {
      const list = this.list();
      untracked(() => {
        if (list && this.demo()) {
          const picture = list.picture;
          const url = picture
            ? picture.startsWith("http")
              ? picture
              : `assets/${picture}`
            : "assets/img/default.jpg";
          this.backgroundImage = `url(${url})`;
          this.colorManagementService.setColorFromUrl(url);
        }
      });
    });
  }

  listBackgroundImg() {
    return `url(${this.getUrlImage()})`;
  }

  getUrlImage() {
    if (
      this.list() &&
      this.list().picture &&
      this.list().picture.startsWith("http")
    ) {
      return this.list().picture;
    } else if (this.list() && this.list().picture) {
      return `assets/${this.list().picture}`;
    }
    return "assets/img/default.jpg";
  }

  archiveList() {
    // todo add a confirm dialog.
    this.wishesListService.archiveWishList(this.list().name).subscribe(
      value => {
        this.snackBar.open(`Votre liste ${this.list().name} a été archivé `);
        this.router.navigate(["/"]);
      },
      error => {
        console.error(error);
        this.snackBar.open(
          `Erreur de l'archivage de la liste ${this.list().name}`
        );
      }
    );
  }

  onClickTabGive(event, isActive) {
    /*if (!isActive) {
      this.wishService.displayActive();
    }*/
  }

  onClickTabArchive(event, isActive) {
    /*if (!isActive) {
      this.wishService.displayArchive();
    }*/
  }

  doNothing(event) {
    event.preventDefault();
    event.stopPropagation();
    return false;
  }
}
