import {
  Component,
  OnInit,
  OnDestroy,
  output,
  input,
  Injector,
  inject,
  ChangeDetectionStrategy
} from "@angular/core";
import { ID } from "@akita-to-ngrx-signals/core";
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

/**
 * Durée d'affichage continu du panneau avant de marquer les notifications comme lues.
 * Facile à changer : Emmanuel peut préférer une autre durée.
 */
export const DELAI_MARQUAGE_LU_MS = 30_000;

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
    MomentModule
  ]
})
export class NotificationsComponent implements OnInit, OnDestroy {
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

  /** Timer du marquage comme lu, annulé si le panneau se ferme avant la fin du délai. */
  private lectureTimer?: ReturnType<typeof setTimeout>;

  ngOnInit() {
    this.vue$ = combineLatest([
      this.notificationsQuery.selectAll(),
      toObservable(this.ouvert, { injector: this.injector }),
      this.rafraichir$
    ]).pipe(
      tap(([list, ouvert]) => {
        if (!ouvert) {
          // panneau fermé avant la fin du délai : rien n'est marqué lu, la mise en avant disparaît
          this.annulerLecture();
          this.nouvelles.clear();
          return;
        }
        // On retient ce qui est nouveau pour la mise en avant…
        const nonLues = list.filter(n => n.unread);
        nonLues.forEach(n => this.nouvelles.add(n.date));
        if (nonLues.length > 0) {
          // …mais le marquage comme lu n'a lieu qu'après DELAI_MARQUAGE_LU_MS d'affichage continu
          this.programmerLecture();
        }
      }),
      map(([items]) => ({ items, nouvelles: new Set(this.nouvelles) }))
    );
    this.isLoading$ = this.notificationsQuery.selectLoading();
  }

  ngOnDestroy() {
    this.annulerLecture();
  }

  /** Marque tout comme lu après DELAI_MARQUAGE_LU_MS ; un timer déjà en cours n'est pas relancé. */
  private programmerLecture() {
    if (this.lectureTimer !== undefined) return;
    this.lectureTimer = setTimeout(() => {
      this.lectureTimer = undefined;
      this.notificationsService.markAllSeen();
    }, DELAI_MARQUAGE_LU_MS);
  }

  private annulerLecture() {
    if (this.lectureTimer !== undefined) {
      clearTimeout(this.lectureTimer);
      this.lectureTimer = undefined;
    }
  }

  /** « Tout marquer comme lu » : la mise en avant disparaît tout de suite, le timer en cours est annulé. */
  toutMarquerCommeLu(event: Event) {
    event.stopPropagation();
    this.annulerLecture();
    this.nouvelles.clear();
    this.notificationsService.markAllSeen();
    this.rafraichir$.next();
  }
}
