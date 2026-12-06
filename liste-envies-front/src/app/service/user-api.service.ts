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

  /** Marque les notifications comme lues jusqu'à `upTo` (ms) ; sans `upTo`, toutes. */
  notificationsSeen(email: string, upTo?: number): Observable<void> {
    const query = upTo ? `?upTo=${upTo}` : "";
    return this.http.post<void>(
      `${this.basePath}/${email}/notifications/seen${query}`,
      null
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
