import { Injectable, inject } from "@angular/core";
import { ID } from "@datorama/akita";
import { NotificationsStore } from "./notifications.store";
import { Notification } from "./notification.model";
import { NotificationsQuery } from "./notifications.query";
import { UserAPIService } from "../../service/user-api.service";
import { UserQuery } from "./user.query";

interface SessionNotifications {
  activite: number;
  deconnecte: boolean;
  affichees: Record<string, number>;
  aLire: Record<string, number>;
}

@Injectable({ providedIn: "root" })
export class NotificationsService {
  private notificationsStore = inject(NotificationsStore);
  private notificationsQuery = inject(NotificationsQuery);
  private api = inject(UserAPIService);
  private userQuery = inject(UserQuery);
  private lecturesConfirmees = new Set<string>();
  private lecturesEnCours = new Set<string>();

  add(notifications: Notification[]) {
    // Un GET commencé avant la confirmation de lecture peut arriver après elle.
    this.notificationsStore.set(notifications.filter(n => !!n.id).map(n => ({
      ...n, unread: !!n.unread && !this.lecturesConfirmees.has(n.id)
    })));
    this.notificationsStore.setLoading(false);
  }

  chargement() { return this.notificationsQuery.selectLoading(); }

  markAllSeen() {
    this.markIdsSeen(this.notificationsQuery.getAll().filter(n => n.unread).map(n => n.id));
  }

  markListSeen(listId: string) {
    if (listId) this.markIdsSeen(this.notificationsQuery.getAll().filter(n => n.unread && n.listId === listId).map(n => n.id));
  }

  markIdsSeen(ids: string[], termine?: (ids: string[]) => void) {
    const email = this.email();
    if (!email) return;
    const eligibles = [...new Set(ids)].filter(id => /^[1-9][0-9]{0,18}$/.test(id) && !this.lecturesEnCours.has(id));
    const envoyes = eligibles.slice(0, 100);
    if (envoyes.length === 0) return;
    const enCours = this.lecturesEnCours;
    envoyes.forEach(id => enCours.add(id));
    const nettoyer = () => envoyes.forEach(id => enCours.delete(id));
    this.api.notificationsReadIds(email, envoyes).subscribe({
      next: confirmes => {
        nettoyer();
        if (this.email() !== email || this.lecturesEnCours !== enCours) return;
        confirmes.forEach(id => this.lecturesConfirmees.add(id));
        this.notificationsStore.update(confirmes, { unread: false });
        termine?.(envoyes);
        if (eligibles.length > envoyes.length) this.markIdsSeen(eligibles.slice(envoyes.length), termine);
      },
      error: nettoyer
    });
  }

  enregistrerAffichage(ids: string[]) {
    const visibles = new Set(ids);
    const nonLues = this.notificationsQuery.getAll().filter(n => n.unread && visibles.has(n.id));
    this.modifierSession(etat => {
      for (const n of nonLues) etat.affichees[n.id] = Date.now();
    });
  }

  reprendreSession() {
    let aLire: string[] = [];
    this.modifierSession(etat => {
      const maintenant = Date.now();
      if (etat.deconnecte || (maintenant - etat.activite >= this.inactiviteMs)) {
        Object.assign(etat.aLire, etat.affichees);
        etat.affichees = {};
        etat.deconnecte = false;
      }
      etat.activite = maintenant;
      aLire = Object.keys(etat.aLire);
    });
    this.markIdsSeen(aLire, termines => this.modifierSession(etat => {
      termines.forEach(id => delete etat.aLire[id]);
    }));
  }

  terminerSession() { this.modifierSession(etat => { etat.deconnecte = true; }); }

  // Seuil convenu : deux heures sans présence au premier plan.
  private readonly inactiviteMs = 2 * 60 * 60 * 1000;

  private modifierSession(action: (etat: SessionNotifications) => void) {
    const email = this.email();
    if (!email) return;
    const cle = `notifications-session-v1:${email}`;
    const maintenant = Date.now();
    try {
      const brut = localStorage.getItem(cle);
      const etat: SessionNotifications = brut ? JSON.parse(brut) : { activite: maintenant, deconnecte: false, affichees: {}, aLire: {} };
      const limite = maintenant - 30 * 24 * 60 * 60 * 1000;
      for (const groupe of [etat.affichees, etat.aLire]) {
        Object.entries(groupe).filter(([, date]) => date < limite).forEach(([id]) => delete groupe[id]);
      }
      action(etat);
      localStorage.setItem(cle, JSON.stringify(etat));
    } catch {
      // Pas de stockage disponible : ne pas déduire de lectures implicites.
    }
  }

  private email() { return this.userQuery.getValue()?.user?.email; }

  update(id: ID, notification: Partial<Notification>) {
    this.notificationsStore.update(id, notification);
  }

  remove(id: ID) { this.notificationsStore.remove(id); }

  reset() {
    this.lecturesConfirmees.clear();
    this.lecturesEnCours = new Set<string>();
    this.notificationsStore.setLoading(true);
    this.notificationsStore.reset();
  }
}
