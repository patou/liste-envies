import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from "@angular/core";
import { MatButton } from "@angular/material/button";
import { MatDialog } from "@angular/material/dialog";
import { MatIcon } from "@angular/material/icon";
import { NotificationPreferencesComponent } from "../notification-preferences/notification-preferences.component";
import { PushNotificationsService } from "../../service/push-notifications.service";
import { UserAPIService } from "../../service/user-api.service";
import { UserQuery } from "../../state/app/user.query";

/**
 * Zone fixe en bas du volet notifications : si les notifications du navigateur et/ou le récapitulatif par e-mail ne sont pas
 * activés, un texte et un bouton pour les activer. Quand tout est activé, un lien vers « Mes notifications » (gestion des e-mails et des notifications).
 */
@Component({
  selector: "app-notification-activation",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButton, MatIcon],
  template: `
    @if (true) {
      <div class="activation" data-testid="notification-activation">
        @if (push.etat() === "inactif") {
          <div class="activation-ligne" data-testid="activation-push">
            <mat-icon aria-hidden="true">notifications_off</mat-icon>
            <span>Les notifications ne sont pas activées sur cet appareil.</span>
            <button mat-flat-button type="button" data-testid="activation-push-bouton" (click)="activerPush()">
              Activer les notifications
            </button>
          </div>
        } @else if (push.etat() === "refuse") {
          <div class="activation-ligne" data-testid="activation-push-bloque">
            <mat-icon aria-hidden="true">block</mat-icon>
            <span>Les notifications sont bloquées dans les réglages de ce navigateur. Autorisez-les pour ce site, puis revenez ici.</span>
          </div>
        }
        @if (mailDesactive()) {
          <div class="activation-ligne" data-testid="activation-mail">
            <mat-icon aria-hidden="true">mail_outline</mat-icon>
            <span>Le récapitulatif par e-mail est désactivé.</span>
            <button mat-flat-button type="button" data-testid="activation-mail-bouton" (click)="reactiverMail()">
              Réactiver le mail
            </button>
          </div>
        }
        @if (push.etat() !== "inactif" && !mailDesactive()) {
          <a
            class="activation-gerer"
            href="javascript:void(0)"
            role="button"
            data-testid="activation-gerer"
            (click)="gerer($event)"
          >
            <mat-icon aria-hidden="true">tune</mat-icon>
            Gérer mes e-mails et notifications
          </a>
        }
        @if (erreur()) {
          <p class="activation-erreur" role="alert" data-testid="activation-erreur">
            Impossible pour le moment. Réessayez plus tard.
          </p>
        }
      </div>
    }
  `,
  styles: [
    `
      :host {
        display: block;
        flex: 0 0 auto;
      }
      .activation {
        padding: 8px 16px;
        border-top: 1px solid rgba(0, 0, 0, 0.12);
        box-shadow: 0 -2px 6px rgba(0, 0, 0, 0.08);
        background: #e8f0fe;
        color: rgba(0, 0, 0, 0.87);
        font-size: 13px;
      }
      .activation-ligne {
        display: grid;
        grid-template-columns: auto 1fr;
        align-items: center;
        gap: 4px 8px;
        padding: 4px 0;
      }
      .activation-ligne button {
        grid-column: 2;
        justify-self: start;
        --mdc-filled-button-container-color: #0288d1;
        --mdc-filled-button-label-text-color: #fff;
        --mat-button-filled-container-color: #0288d1;
        --mat-button-filled-label-text-color: #fff;
        background-color: #0288d1;
        color: #fff;
      }
      .activation-gerer {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 0;
        color: #0b57d0;
        font-weight: 500;
        text-decoration: underline;
        cursor: pointer;
      }
      .activation-erreur {
        margin: 4px 0 0;
        color: #b3261e;
      }
    `
  ]
})
export class NotificationActivationComponent {
  push = inject(PushNotificationsService);
  private api = inject(UserAPIService);
  private userQuery = inject(UserQuery);
  private dialog = inject(MatDialog);

  /** Le volet est-il ouvert ? À chaque ouverture on relit l'état (le réglage a pu changer ailleurs). */
  readonly ouvert = input<boolean>(true);

  mailDesactive = signal(false);
  erreur = signal(false);
  private frequence = signal<string | null>(null);

  constructor() {
    effect(() => {
      if (this.ouvert()) void this.actualiser();
    });
  }

  private email() {
    return this.userQuery.getValue()?.user?.email ?? "";
  }

  async actualiser(): Promise<void> {
    await this.push.initialiser();
    const email = this.email();
    if (!email) return;
    this.api.notificationPreferences(email).subscribe({
      next: p => {
        this.frequence.set(p.digestFrequency);
        this.mailDesactive.set(p.digestFrequency === "NEVER");
      },
      error: () => this.mailDesactive.set(false)
    });
  }

  gerer(event: Event) {
    event.preventDefault();
    this.dialog.open(NotificationPreferencesComponent, { width: "min(420px, 92vw)" });
  }

  async activerPush() {
    this.erreur.set(false);
    try {
      await this.push.activer(this.email());
    } catch {
      this.erreur.set(true);
    }
  }

  reactiverMail() {
    this.erreur.set(false);
    this.api.notificationPreferences(this.email()).subscribe({
      next: p =>
        this.api.saveNotificationPreferences(this.email(), { ...p, digestFrequency: "DAILY" }).subscribe({
          next: () => this.mailDesactive.set(false),
          error: () => this.erreur.set(true)
        }),
      error: () => this.erreur.set(true)
    });
  }
}
