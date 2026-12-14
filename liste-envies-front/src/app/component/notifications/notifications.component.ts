import {
  Component,
  OnInit,
  output,
  input,
  ElementRef,
  DestroyRef,
  afterRenderEffect,
  inject,
  ChangeDetectionStrategy,
  computed
} from "@angular/core";
import { ID } from "@datorama/akita";
import { Observable } from "rxjs";
import { toSignal } from "@angular/core/rxjs-interop";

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
export class NotificationsComponent implements OnInit {
  private notificationsQuery = inject(NotificationsQuery);
  private notificationsService = inject(NotificationsService);
  private element = inject<ElementRef<HTMLElement>>(ElementRef);
  private items = toSignal(this.notificationsQuery.selectAll(), { initialValue: [] });

  Notification_type = Notification_type;
  isLoading$: Observable<boolean>;
  readonly onSelect = output<void>();
  readonly ouvert = input<boolean>(true);

  readonly sections = computed(() => {
    const items = this.items();
    return [
      { titre: "Non lues", id: "notifications-nouvelles", items: items.filter(n => n.unread) },
      { titre: "Historique", id: "notifications-vues", items: items.filter(n => !n.unread) }
    ];
  });

  constructor() {
    const hote = this.element.nativeElement;
    let image: number | undefined;
    const relever = () => {
      if (image !== undefined) return;
      image = requestAnimationFrame(() => {
        image = undefined;
        if (!this.ouvert() || document.visibilityState !== "visible") return;
        const cadre = hote.closest(".sidenav-content") ?? hote;
        const zone = cadre.getBoundingClientRect();
        const visibles = Array.from(hote.querySelectorAll<HTMLElement>("[data-notification-id]")).filter(ligne => {
          const rect = ligne.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && rect.right > Math.max(0, zone.left)
            && rect.left < Math.min(window.innerWidth, zone.right) && rect.bottom > Math.max(0, zone.top)
            && rect.top < Math.min(window.innerHeight, zone.bottom);
        }).map(ligne => ligne.dataset.notificationId ?? "");
        if (visibles.length) this.notificationsService.enregistrerAffichage(visibles);
      });
    };
    const dom = new MutationObserver(relever);
    dom.observe(hote, { childList: true, subtree: true });
    afterRenderEffect(() => { this.ouvert(); this.items(); relever(); });
    document.addEventListener("visibilitychange", relever);
    document.addEventListener("scroll", relever, true);
    window.addEventListener("resize", relever);
    const panneau = hote.closest("mat-sidenav");
    panneau?.addEventListener("transitionend", relever);
    inject(DestroyRef).onDestroy(() => {
      dom.disconnect();
      if (image !== undefined) cancelAnimationFrame(image);
      document.removeEventListener("visibilitychange", relever);
      document.removeEventListener("scroll", relever, true);
      window.removeEventListener("resize", relever);
      panneau?.removeEventListener("transitionend", relever);
    });
  }

  ngOnInit() { this.isLoading$ = this.notificationsQuery.selectLoading(); }

  lire(notification: Notification) {
    if (notification.unread) this.notificationsService.markIdsSeen([notification.id]);
  }

  toutMarquerCommeLu(event: Event) {
    event.stopPropagation();
    this.notificationsService.markAllSeen();
  }
}
