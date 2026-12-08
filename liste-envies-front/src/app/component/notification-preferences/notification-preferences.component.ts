import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import {
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogTitle
} from "@angular/material/dialog";
import { MatButton } from "@angular/material/button";
import { MatCheckbox } from "@angular/material/checkbox";
import { MatRadioButton, MatRadioGroup } from "@angular/material/radio";
import { PushNotificationsService } from "../../service/push-notifications.service";
import { UserAPIService } from "../../service/user-api.service";
import { UserQuery } from "../../state/app/user.query";
import { Notification_type } from "../../state/app/notification.model";

export type FrequenceRecap = "DAILY" | "WEEKLY" | "NEVER";

export interface PreferencesNotifications {
  digestFrequency: FrequenceRecap;
  digestTypes: Notification_type[];
}

/**
 * Préférences de notification : récapitulatif par e-mail (fréquence et types). Chaque changement est
 * enregistré tout de suite, sans bouton « Enregistrer ». Le bouton « Envoyer l'e-mail maintenant » envoie
 * le récapitulatif actuel au seul utilisateur connecté, pour tester l'envoi et voir le rendu.
 */
@Component({
  selector: "app-notification-preferences",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    MatDialogTitle,
    MatDialogContent,
    MatDialogActions,
    MatDialogClose,
    MatButton,
    MatCheckbox,
    MatRadioGroup,
    MatRadioButton
  ],
  templateUrl: "./notification-preferences.component.html",
  styleUrls: ["./notification-preferences.component.scss"]
})
export class NotificationPreferencesComponent implements OnInit {
  private api = inject(UserAPIService);
  private userQuery = inject(UserQuery);

  readonly types: { valeur: Notification_type; libelle: string }[] = [
    { valeur: Notification_type.ADD_NOTE, libelle: "Commentaires" },
    { valeur: Notification_type.ADD_WISH, libelle: "Nouvelles envies" },
    { valeur: Notification_type.GIVEN_WISH, libelle: "Envies offertes" },
    { valeur: Notification_type.ADD_USER, libelle: "Listes partagées avec moi" },
    { valeur: Notification_type.NEW_LIST, libelle: "Nouvelles listes" },
    { valeur: Notification_type.UPDATE_WISH, libelle: "Modifications d'envies" }
  ];

  push = inject(PushNotificationsService);
  erreurPush = signal(false);
  prefs = signal<PreferencesNotifications | null>(null);
  erreur = signal(false);
  envoiEnCours = signal(false);
  messageEnvoi = signal<string | null>(null);
  testPushEnCours = signal(false);
  messageTestPush = signal<string | null>(null);

  private email() {
    return this.userQuery.getValue()?.user?.email ?? "";
  }

  async activerPush() {
    this.erreurPush.set(false);
    try {
      await this.push.activer(this.email());
    } catch {
      this.erreurPush.set(true);
    }
  }

  async desactiverPush() {
    this.erreurPush.set(false);
    try {
      await this.push.desactiver(this.email());
    } catch {
      this.erreurPush.set(true);
    }
  }

  testerPush() {
    this.testPushEnCours.set(true);
    this.messageTestPush.set(null);
    this.api.testerPush(this.email()).subscribe({
      next: r => {
        this.testPushEnCours.set(false);
        this.messageTestPush.set(r.message);
      },
      error: () => {
        this.testPushEnCours.set(false);
        this.messageTestPush.set("Envoi impossible pour le moment. Réessayez plus tard.");
      }
    });
  }

  envoyerMaintenant() {
    this.envoiEnCours.set(true);
    this.messageEnvoi.set(null);
    this.api.envoyerRecapMaintenant().subscribe({
      next: r => {
        this.envoiEnCours.set(false);
        this.messageEnvoi.set(r.message);
      },
      error: () => {
        this.envoiEnCours.set(false);
        this.messageEnvoi.set("Envoi impossible pour le moment. Réessayez plus tard.");
      }
    });
  }

  ngOnInit() {
    void this.push.initialiser(this.email());
    this.api.notificationPreferences(this.email()).subscribe({
      next: p => this.prefs.set(p),
      error: () => this.erreur.set(true)
    });
  }

  changerFrequence(frequence: FrequenceRecap) {
    const p = this.prefs();
    if (p) this.enregistrer({ ...p, digestFrequency: frequence });
  }

  changerType(type: Notification_type, coche: boolean) {
    const p = this.prefs();
    if (!p) return;
    const sans = p.digestTypes.filter(t => t !== type);
    this.enregistrer({ ...p, digestTypes: coche ? [...sans, type] : sans });
  }

  private enregistrer(suivantes: PreferencesNotifications) {
    const avant = this.prefs();
    this.prefs.set(suivantes); // affichage immédiat
    this.erreur.set(false);
    this.api.saveNotificationPreferences(this.email(), suivantes).subscribe({
      next: p => this.prefs.set(p),
      error: () => {
        this.prefs.set(avant); // on revient à ce que le serveur connaît
        this.erreur.set(true);
      }
    });
  }
}
