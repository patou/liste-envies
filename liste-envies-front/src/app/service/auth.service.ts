import { Injectable, inject } from "@angular/core";
import { lastValueFrom, AsyncSubject, Observable } from "rxjs";
import type { User as FirebaseUser, UserInfo } from "firebase/auth";
import {
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest
} from "@angular/common/http";
import { MatDialog } from "@angular/material/dialog";
import { Auth, user, signOut } from "@angular/fire/auth";
import { distinctUntilChanged, map, tap } from "rxjs/operators";
import { WishesListService } from "../state/wishes/wishes-list.service";
import { UserService } from "../state/app/user.service";
import { UserQuery } from "../state/app/user.query";
import { UserState } from "../state/app/user.store";

@Injectable()
export class AuthService implements HttpInterceptor {
  private auth = inject(Auth);
  dialog = inject(MatDialog);
  private wishesList = inject(WishesListService);
  private userService = inject(UserService);
  private userQuery = inject(UserQuery);

  public static currentUser: FirebaseUser;
  public static currentToken: string;

  public user: Observable<FirebaseUser | null>;
  private firebaseAuthInit$: AsyncSubject<boolean> =
    new AsyncSubject<boolean>();
  private _init: boolean = false;

  constructor() {
    this.user = this.userQuery
      .select()
      .pipe(map((state: UserState) => state.user as FirebaseUser | null));

    this.subscribeToAuthState();
  }

  init(): Promise<boolean> {
    return this._init ? Promise.resolve(true) : this.subscribeToAuthState();
  }

  private subscribeToAuthState(): Promise<boolean> {
    user(this.auth)
      .pipe(
        // Ne pas utiliser distinct() ici : il memorise toutes les cles vues,
        // donc apres un premier etat "non connecte" (uid undefined), la
        // deconnexion (retour a null) etait filtree et jamais appliquee.
        distinctUntilChanged(
          (previous: FirebaseUser | null, current: FirebaseUser | null) =>
            previous?.uid === current?.uid
        ),
        tap(this.emitInitEventForFirstTime())
      )
      .subscribe(
        (user: FirebaseUser | null) => {
          if (user) {
            const isNewUser = this.isADifferentUserOrIsNotInitialised(user);
            AuthService.currentUser = user;
            if (isNewUser) {
              this.initUser(user);
            }
          } else {
            this.resetCurrentUser();
          }
        },
        error => {
          console.error("error with login :", error);
          this.resetCurrentUser();
        }
      );
    return lastValueFrom(this.firebaseAuthInit$);
  }

  private emitInitEventForFirstTime() {
    return () => {
      if (!this._init) {
        console.log("Alread init");
        this.firebaseAuthInit$.next(true);
        this.firebaseAuthInit$.complete();
        this._init = true;
      }
    };
  }

  private isADifferentUserOrIsNotInitialised(user: FirebaseUser) {
    return (
      (AuthService.currentUser && user.uid !== AuthService.currentUser.uid) ||
      !AuthService.currentUser
    );
  }

  /**
   * Après une mise à jour du profil (ex: nom d'affichage à l'inscription), le jeton
   * déjà émis ne contient pas les nouvelles informations (le backend a besoin du nom).
   * On force un nouveau jeton et on resynchronise l'utilisateur.
   */
  async refreshUser(user: FirebaseUser): Promise<void> {
    await user.reload();
    AuthService.currentUser = user;
    await this.initUser(user, true);
  }

  private initUser(user: FirebaseUser, forceRefresh = false): Promise<void> {
    return user.getIdToken(forceRefresh).then((token: string) => {
      AuthService.currentToken = token;
      const currentUserInfo: UserInfo = {
        displayName: user.displayName,
        email: user.email,
        phoneNumber: user.email,
        photoURL: user.photoURL,
        providerId: user.providerId,
        uid: user.uid
      };

      this.userService.login(currentUserInfo, token);
      this.wishesList.updateAllWishlist();
    });
  }

  private resetCurrentUser() {
    if (AuthService.currentUser != null) {
      AuthService.currentUser = null;
      AuthService.currentToken = null;
      this.userService.logout();
      this.wishesList.updateAllWishlist();
    }
  }

  intercept(
    req: HttpRequest<any>,
    next: HttpHandler
  ): Observable<HttpEvent<any>> {
    let httpHeaders;
    if (AuthService.currentToken) {
      httpHeaders = req.headers.set(
        "Authorization",
        "Bearer " + AuthService.currentToken
      );
    } else {
      httpHeaders = req.headers;
    }

    const newReq = req.clone({
      headers: httpHeaders
    });
    return next.handle(newReq);
  }

  logout() {
    signOut(this.auth);
  }

  isConnected(): Observable<boolean> {
    return user(this.auth).pipe(map((user: FirebaseUser | null) => !!user));
  }
}
