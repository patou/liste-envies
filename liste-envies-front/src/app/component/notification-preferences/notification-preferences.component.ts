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
 * enregistré tout de suite, sans bouton « Enregistrer ».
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
  template: `
    <h2 mat-dialog-title>Mes notifications</h2>
    <mat-dialog-content class="prefs">
      @if (erreur()) {
        <p class="prefs-erreur" role="alert" data-testid="prefs-erreur">
          Impossible d'enregistrer ou de charger vos préférences. Réessayez plus tard.
        </p>
      }
      @if (prefs(); as p) {
        <h3>Notifications sur cet appareil</h3>
        @switch (push.etat()) {
          @case ("indisponible") {
            <p class="prefs-aide" data-testid="push-indisponible">
              Les notifications sur l'appareil ne sont pas disponibles ici (navigateur non compatible ou service non
              configuré).
            </p>
          }
          @case ("refuse") {
            <p class="prefs-aide" data-testid="push-refuse">
              Les notifications sont bloquées dans les réglages de ce navigateur. Autorisez-les pour ce site, puis
              revenez ici.
            </p>
          }
          @case ("actif") {
            <p class="prefs-aide">Activées sur cet appareil. Le texte des commentaires n'y apparaît jamais.</p>
            <button mat-stroked-button type="button" data-testid="push-desactiver" (click)="desactiverPush()">
              Désactiver sur cet appareil
            </button>
          }
          @default {
            <p class="prefs-aide">Une alerte courte sur cet appareil, sans le texte des commentaires.</p>
            <button
              mat-flat-button
              type="button"
              data-testid="push-activer"
              [disabled]="push.etat() === 'en-cours'"
              (click)="activerPush()"
            >
              Activer les notifications
            </button>
          }
        }
        @if (erreurPush()) {
          <p class="prefs-erreur" role="alert" data-testid="push-erreur">
            Activation impossible pour le moment. Réessayez plus tard.
          </p>
        }

        <h3>Récapitulatif par e-mail</h3>
        <p class="prefs-aide">
          Envoyé à l'adresse de votre compte, seulement s'il y a du nouveau.
        </p>
        <mat-radio-group
          class="prefs-frequence"
          data-testid="prefs-frequence"
          [ngModel]="p.digestFrequency"
          (ngModelChange)="changerFrequence($event)"
          aria-label="Fréquence du récapitulatif par e-mail"
        >
          <mat-radio-button value="DAILY">Tous les jours (8 h)</mat-radio-button>
          <mat-radio-button value="WEEKLY">Chaque lundi (8 h)</mat-radio-button>
          <mat-radio-button value="NEVER">Jamais</mat-radio-button>
        </mat-radio-group>

        <h3>Quoi ?</h3>
        <div class="prefs-types" [class.prefs-desactive]="p.digestFrequency === 'NEVER'">
          @for (t of types; track t.valeur) {
            <mat-checkbox
              [checked]="p.digestTypes.includes(t.valeur)"
              [disabled]="p.digestFrequency === 'NEVER'"
              (change)="changerType(t.valeur, $event.checked)"
              [attr.data-testid]="'prefs-type-' + t.valeur"
              >{{ t.libelle }}</mat-checkbox
            >
          }
        </div>
        <p class="prefs-aide">
          Le texte des commentaires n'est jamais envoyé par e-mail, et les commentaires cachés aux
          bénéficiaires ne leur sont jamais signalés.
        </p>
      } @else if (!erreur()) {
        <p>Chargement…</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Fermer</button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      .prefs h3 {
        margin: 16px 0 4px;
        font-size: 15px;
      }
      .prefs-aide {
        margin: 0 0 8px;
        font-size: 12px;
        opacity: 0.75;
      }
      .prefs-frequence,
      .prefs-types {
        display: flex;
        flex-direction: column;
      }
      .prefs-desactive {
        opacity: 0.5;
      }
      .prefs-erreur {
        color: #b3261e;
      }
    `
  ]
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

  ngOnInit() {
    void this.push.initialiser();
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
