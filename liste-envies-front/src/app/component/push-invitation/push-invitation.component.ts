import { ChangeDetectionStrategy, Component, effect, inject } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { map } from "rxjs";
import { MatButton } from "@angular/material/button";
import { MatIcon } from "@angular/material/icon";
import { PushNotificationsService } from "../../service/push-notifications.service";
import { UserQuery } from "../../state/app/user.query";

/** Invite de première visite : activer les notifications sur l'appareil, ou « Plus tard » (jamais reproposée). */
@Component({
  selector: "app-push-invitation",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButton, MatIcon],
  template: `
    @if (push.invitation() && email()) {
      <div class="invitation" role="dialog" aria-label="Notifications" data-testid="push-invitation">
        <mat-icon aria-hidden="true">notifications_active</mat-icon>
        <div class="invitation-texte">
          <strong>Être prévenu des nouveautés ?</strong>
          <span>Une alerte courte sur cet appareil, sans le texte des commentaires.</span>
          <span class="invitation-etape" data-testid="push-invitation-explication">
            Après « Activer », votre navigateur vous demandera l'autorisation : choisissez « Autoriser » pour
            recevoir les alertes.
          </span>
        </div>
        <div class="invitation-actions">
          <button mat-button type="button" data-testid="push-invitation-plus-tard" (click)="push.refuserInvitation()">
            Plus tard
          </button>
          <button
            mat-flat-button
            type="button"
            data-testid="push-invitation-activer"
            (click)="push.accepterInvitation(email()!)"
          >
            Activer
          </button>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .invitation {
        position: fixed;
        left: 16px;
        right: 16px;
        bottom: 16px;
        max-width: 460px;
        margin: 0 auto;
        z-index: 1000;
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
        padding: 12px 16px;
        border-radius: 12px;
        background: #fff;
        color: rgba(0, 0, 0, 0.87);
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
      }
      .invitation-texte {
        display: flex;
        flex-direction: column;
        flex: 1 1 200px;
        font-size: 13px;
      }
      .invitation-actions .mat-mdc-unelevated-button {
        --mdc-filled-button-container-color: #0288d1;
        --mdc-filled-button-label-text-color: #fff;
        --mat-button-filled-container-color: #0288d1;
        --mat-button-filled-label-text-color: #fff;
        background-color: #0288d1;
        color: #fff;
      }
      .invitation-etape {
        margin-top: 4px;
        opacity: 0.8;
      }
      .invitation-actions {
        display: flex;
        gap: 4px;
        margin-left: auto;
      }
    `
  ]
})
export class PushInvitationComponent {
  push = inject(PushNotificationsService);
  private userQuery = inject(UserQuery);
  email = toSignal(this.userQuery.select(s => s.user?.email ?? null).pipe(map(e => e)), { initialValue: null as string | null });

  constructor() {
    effect(() => {
      if (this.email()) void this.push.preparerInvitation(this.email()!);
    });
  }
}
