import { Injectable, inject } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable } from "rxjs";
import { WishItem } from "../models/WishItem";
import { Notification } from "../state/app/notification.model";

@Injectable({
  providedIn: "root"
})
export class UserAPIService {
  private http = inject(HttpClient);

  private readonly basePath = "/api/utilisateur";

  notifications(email: string): Observable<Notification[]> {
    return this.http.get<Notification[]>(
      `${this.basePath}/${email}/notifications`
    );
  }

  /** Marque les notifications comme lues jusqu'à `upTo` (ms) ; sans `upTo`, toutes ; avec `listId`, celles de cette liste. */
  notificationsSeen(email: string, upTo?: number, listId?: string): Observable<void> {
    const params: string[] = [];
    if (upTo) params.push(`upTo=${upTo}`);
    if (listId) params.push(`listId=${encodeURIComponent(listId)}`);
    const query = params.length ? `?${params.join("&")}` : "";
    return this.http.post<void>(
      `${this.basePath}/${email}/notifications/seen${query}`,
      null
    );
  }

  notificationPreferences(email: string): Observable<any> {
    return this.http.get<any>(`${this.basePath}/${email}/notifications/preferences`);
  }

  /** Bouton « Envoyer l'e-mail maintenant » : récapitulatif immédiat au seul utilisateur connecté (test de rendu). */
  envoyerRecapMaintenant(): Observable<{ envoye: boolean; message: string }> {
    return this.http.post<{ envoye: boolean; message: string }>(
      "/api/digest/envoyer-maintenant",
      null
    );
  }

  saveNotificationPreferences(email: string, prefs: any): Observable<any> {
    return this.http.put<any>(
      `${this.basePath}/${email}/notifications/preferences`,
      prefs
    );
  }

  registerPushToken(email: string, token: string): Observable<void> {
    return this.http.put<void>(
      `${this.basePath}/${email}/notifications/push-token`,
      { token }
    );
  }

  /** Clé publique Web Push du serveur (variable VAPID_PUBLIC_KEY) ; chaîne vide si non configurée. */
  pushConfig(email: string): Observable<{ vapidKey: string }> {
    return this.http.get<{ vapidKey: string }>(`${this.basePath}/${email}/notifications/push-config`);
  }

  /** Bouton « Envoyer une notification de test » : push à mes appareils, sans toucher au lu/non lu. */
  testerPush(email: string): Observable<{ envoye: boolean; appareils: number; message: string }> {
    return this.http.post<{ envoye: boolean; appareils: number; message: string }>(
      `${this.basePath}/${email}/notifications/push-test`,
      null
    );
  }

  unregisterPushToken(email: string, token: string): Observable<void> {
    return this.http.post<void>(
      `${this.basePath}/${email}/notifications/push-token/delete`,
      { token }
    );
  }

  given(email: string): Observable<WishItem[]> {
    return this.http.get<WishItem[]>(`${this.basePath}/${email}/given`);
  }

  archived(email: string): Observable<WishItem[]> {
    return this.http.get<WishItem[]>(`${this.basePath}/${email}/archived`);
  }

  my(): Observable<any> {
    return this.http.get<any>(`${this.basePath}/my`);
  }
}
