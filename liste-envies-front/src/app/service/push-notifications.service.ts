import { Injectable, inject, signal } from "@angular/core";
import { firstValueFrom } from "rxjs";
import { environment } from "../../environments/environment";
import { UserAPIService } from "./user-api.service";

export type EtatPush = "indisponible" | "refuse" | "inactif" | "actif" | "en-cours";

const CLE_JETON = "push-token";
const CLE_INVITATION = "push-invitation-vue";

/** Accès au navigateur, séparé pour pouvoir le remplacer dans les tests. */
export interface NavigateurPush {
  vapidKey: string;
  pris: () => Promise<boolean>;
  permission: () => NotificationPermission | "unsupported";
  demander: () => Promise<NotificationPermission>;
  obtenirJeton: (vapidKey: string) => Promise<string>;
  supprimerJeton: () => Promise<void>;
  lire: () => string | null;
  ecrire: (jeton: string | null) => void;
  invitationVue: () => boolean;
  marquerInvitationVue: () => void;
}

/** Implémentation réelle : service worker + Firebase Cloud Messaging. */
export function navigateurReel(): NavigateurPush {
  return {
    vapidKey: (environment as { vapidKey?: string }).vapidKey ?? "",
    pris: async () => {
      if (!("serviceWorker" in navigator) || !("Notification" in window)) return false;
      const { isSupported } = await import("firebase/messaging");
      return isSupported();
    },
    permission: () => ("Notification" in window ? Notification.permission : "unsupported"),
    demander: () => Notification.requestPermission(),
    obtenirJeton: async (vapidKey: string) => {
      const { getApp, getApps, initializeApp } = await import("firebase/app");
      const { getMessaging, getToken } = await import("firebase/messaging");
      const app = getApps().length ? getApp() : initializeApp(environment.firebaseConfig);
      const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
      await navigator.serviceWorker.ready;
      return getToken(getMessaging(app), {
        vapidKey,
        serviceWorkerRegistration: registration
      });
    },
    supprimerJeton: async () => {
      const { getApp, getApps } = await import("firebase/app");
      const { getMessaging, deleteToken } = await import("firebase/messaging");
      if (getApps().length) await deleteToken(getMessaging(getApp()));
    },
    lire: () => localStorage.getItem(CLE_JETON),
    ecrire: j => (j ? localStorage.setItem(CLE_JETON, j) : localStorage.removeItem(CLE_JETON)),
    invitationVue: () => localStorage.getItem(CLE_INVITATION) === "1",
    marquerInvitationVue: () => localStorage.setItem(CLE_INVITATION, "1")
  };
}

/**
 * Notifications push de cet appareil : activation explicite (jamais de demande de permission au chargement),
 * jeton enregistré côté serveur, désactivation possible à tout moment.
 */
@Injectable({ providedIn: "root" })
export class PushNotificationsService {
  private api = inject(UserAPIService);
  navigateur: NavigateurPush = navigateurReel();

  readonly etat = signal<EtatPush>("indisponible");
  /** Invite de première visite affichée ou non. */
  readonly invitation = signal(false);

  /**
   * Propose une seule fois d'activer les notifications : seulement si c'est possible, pas déjà actif, pas bloqué
   * par le navigateur et pas déjà proposé (réponse mémorisée sur cet appareil).
   */
  async preparerInvitation(email = ""): Promise<void> {
    await this.initialiser(email);
    this.invitation.set(this.etat() === "inactif" && !this.navigateur.invitationVue());
  }

  /** « Plus tard » : on ne reproposera pas à chaque visite. */
  refuserInvitation(): void {
    this.navigateur.marquerInvitationVue();
    this.invitation.set(false);
  }

  /** « Activer » : la permission du navigateur est demandée ici, au clic. */
  async accepterInvitation(email: string): Promise<void> {
    this.navigateur.marquerInvitationVue();
    this.invitation.set(false);
    try {
      await this.activer(email);
    } catch {
      /* l'utilisateur pourra réessayer depuis « Mes notifications » */
    }
  }

  /**
   * La clé publique vient du serveur (variable GitHub VAPID_PUBLIC_KEY injectée au déploiement), pas du code.
   * Absente ou injoignable : push désactivés, sans erreur.
   */
  private async chargerCle(email: string): Promise<void> {
    if (this.navigateur.vapidKey || !email) return;
    try {
      this.navigateur.vapidKey = (await firstValueFrom(this.api.pushConfig(email))).vapidKey ?? "";
    } catch {
      this.navigateur.vapidKey = "";
    }
  }

  async initialiser(email = ""): Promise<void> {
    const n = this.navigateur;
    await this.chargerCle(email);
    if (!n.vapidKey || !(await n.pris())) {
      this.etat.set("indisponible");
    } else if (n.permission() === "denied") {
      this.etat.set("refuse");
    } else {
      this.etat.set(n.lire() && n.permission() === "granted" ? "actif" : "inactif");
    }
  }

  async activer(email: string): Promise<void> {
    const n = this.navigateur;
    this.etat.set("en-cours");
    try {
      const permission = await n.demander();
      if (permission !== "granted") {
        this.etat.set(permission === "denied" ? "refuse" : "inactif");
        return;
      }
      const jeton = await n.obtenirJeton(n.vapidKey);
      await firstValueFrom(this.api.registerPushToken(email, jeton));
      n.ecrire(jeton);
      this.etat.set("actif");
    } catch {
      this.etat.set("inactif");
      throw new Error("activation-impossible");
    }
  }

  async desactiver(email: string): Promise<void> {
    const n = this.navigateur;
    const jeton = n.lire();
    try {
      if (jeton) await firstValueFrom(this.api.unregisterPushToken(email, jeton));
      await n.supprimerJeton();
    } finally {
      n.ecrire(null);
      this.etat.set("inactif");
    }
  }
}
