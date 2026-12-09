import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from "@angular/core";
import { MatButton } from "@angular/material/button";
import { MatDialog } from "@angular/material/dialog";
import { MatIcon } from "@angular/material/icon";
import { firstValueFrom } from "rxjs";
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
  templateUrl: "./notification-activation.component.html",
  styleUrls: ["./notification-activation.component.scss"]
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
    await this.push.initialiser(this.email());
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

  async reactiverMail() {
    this.erreur.set(false);
    try {
      const email = this.email();
      const p = await firstValueFrom(this.api.notificationPreferences(email));
      await firstValueFrom(this.api.saveNotificationPreferences(email, { ...p, digestFrequency: "DAILY" }));
      this.mailDesactive.set(false);
    } catch {
      this.erreur.set(true);
    }
  }
}
