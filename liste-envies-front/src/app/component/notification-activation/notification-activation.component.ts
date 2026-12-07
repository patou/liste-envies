import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from "@angular/core";
import { MatButton } from "@angular/material/button";
import { MatIcon } from "@angular/material/icon";
import { PushNotificationsService } from "../../service/push-notifications.service";
import { UserAPIService } from "../../service/user-api.service";
import { UserQuery } from "../../state/app/user.query";

/**
 * En tête du volet notifications : si les notifications du navigateur et/ou le récapitulatif par e-mail ne sont pas
 * activés, un texte et un bouton pour les activer. Rien ne s'affiche quand tout est activé.
 */
@Component({
  selector: "app-notification-activation",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButton, MatIcon],
  template: `
    @if (push.etat() === "inactif" || push.etat() === "refuse" || mailDesactive()) {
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
      .activation {
        margin: 8px 12px;
        padding: 8px 12px;
        border-radius: 8px;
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
