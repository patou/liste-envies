import {
  Component,
  OnInit,
  output,
  input,
  Injector,
  inject,
  ChangeDetectionStrategy
} from "@angular/core";
import { ID } from "@datorama/akita";
import { BehaviorSubject, Observable, combineLatest } from "rxjs";
import { toObservable } from "@angular/core/rxjs-interop";
import { map, tap } from "rxjs/operators";
import { NotificationsService } from "../../state/app/notifications.service";
import { NotificationsQuery } from "../../state/app/notifications.query";
import {
  Notification,
  Notification_type
} from "../../state/app/notification.model";
import {
  MatNavList,
  MatListItem,
  MatDivider,
  MatListItemIcon,
  MatListItemTitle,
  MatListItemLine
} from "@angular/material/list";
import { RouterLink } from "@angular/router";
import { MatIcon } from "@angular/material/icon";
import { MatButton } from "@angular/material/button";
import { MatTooltip } from "@angular/material/tooltip";
import { AsyncPipe, DatePipe } from "@angular/common";
import { StripTagsPipe } from "../../shared/pipes/strip-tags.pipe";
import { TruncatePipe } from "../../shared/pipes/truncate.pipe";
import { MomentModule } from "ngx-moment";
import { NotificationActivationComponent } from "../notification-activation/notification-activation.component";

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: "app-notifications",
  templateUrl: "./notifications.component.html",
  styleUrls: ["./notifications.component.scss"],
  imports: [
    MatNavList,
    MatListItem,
    RouterLink,
    MatIcon,
    MatButton,
    MatListItemIcon,
    MatListItemTitle,
    MatListItemLine,
    MatTooltip,
    MatDivider,
    AsyncPipe,
    DatePipe,
    StripTagsPipe,
    TruncatePipe,
    MomentModule,
    NotificationActivationComponent
  ]
})
export class NotificationsComponent implements OnInit {
  private notificationsQuery = inject(NotificationsQuery);
  private notificationsService = inject(NotificationsService);
  private injector = inject(Injector);

  Notification_type = Notification_type;

  vue$: Observable<{ items: Notification[]; nouvelles: Set<number> }>;
  /** Notifications non lues à l'ouverture du panneau : elles restent mises en avant pendant cette visite. */
  private nouvelles = new Set<number>();
  /** Réémet la vue quand « Tout marquer comme lu » retire la mise en avant sans changement du store. */
  private rafraichir$ = new BehaviorSubject<void>(undefined);
  isLoading$: Observable<boolean>;

  readonly onSelect = output<void>();

  /** Le panneau est-il ouvert ? Les notifications ne sont lues qu'à l'ouverture (le composant existe déjà fermé). */
  readonly ouvert = input<boolean>(true);

  ngOnInit() {
    this.vue$ = combineLatest([
      this.notificationsQuery.selectAll(),
      toObservable(this.ouvert, { injector: this.injector }),
      this.rafraichir$
    ]).pipe(
      tap(([list, ouvert]) => {
        if (!ouvert) {
          // panneau fermé : rien n'est lu, la mise en avant de la visite précédente disparaît
          this.nouvelles.clear();
          return;
        }
        // Ouvrir le panneau = lire : on retient ce qui est nouveau, puis on marque tout comme lu
        const nonLues = list.filter(n => n.unread);
        nonLues.forEach(n => this.nouvelles.add(n.date));
        if (nonLues.length > 0) {
          this.notificationsService.markAllSeen();
        }
      }),
      map(([items]) => ({ items, nouvelles: new Set(this.nouvelles) }))
    );
    this.isLoading$ = this.notificationsQuery.selectLoading();
  }

  /** « Tout marquer comme lu » : la mise en avant disparaît tout de suite, le curseur de lecture est déjà à jour. */
  toutMarquerCommeLu(event: Event) {
    event.stopPropagation();
    this.nouvelles.clear();
    this.notificationsService.markAllSeen();
    this.rafraichir$.next();
  }
}
