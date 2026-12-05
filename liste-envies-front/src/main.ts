import {
  enableProdMode,
  provideZonelessChangeDetection,
  LOCALE_ID,
  provideAppInitializer,
  inject
} from "@angular/core";

import { environment } from "./environments/environment";
import { provideFirebaseApp } from "@angular/fire/app";
import { getApps, initializeApp, getApp } from "firebase/app";
import { configureAkita } from "./app/akita-config";
import { provideAuth } from "@angular/fire/auth";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { provideFirestore } from "@angular/fire/firestore";
import { getFirestore } from "firebase/firestore";
import { HTTP_INTERCEPTORS } from "@angular/common/http";
import { AuthService } from "./app/service/auth.service";
import { WishListApiService } from "./app/service/wish-list-api.service";
import { WishListGuard } from "./app/service/wishListResolve";
import { WishListItemsResolver } from "./app/service/wishListItemsResolve";
import { WishListItemsArchivedResolver } from "./app/service/wishListItemsArchivedResolve";
import { WishListItemsReceivedResolver } from "./app/service/wishListItemsReceivedResolve";
import { registerLocaleData } from "@angular/common";
import { AppComponent } from "./app/app.component";
import { uiProviders } from "./app/app.config";
import { bootstrapApplication } from "@angular/platform-browser";

import localeFr from "@angular/common/locales/fr";

const app =
  getApps().length === 0 ? initializeApp(environment.firebaseConfig) : getApp();
registerLocaleData(localeFr, "fr");

configureAkita();

if (environment.production) {
  enableProdMode();
}

bootstrapApplication(AppComponent, {
  providers: [
    provideZonelessChangeDetection(),
    uiProviders,
    AuthService,
    provideFirebaseApp(() => app),
    provideAuth(() => {
      const auth = getAuth(app);
      if (environment.authEmulatorUrl) {
        connectAuthEmulator(auth, environment.authEmulatorUrl, { disableWarnings: true });
      }
      return auth;
    }),
    provideFirestore(() => getFirestore(app)),
    {
      provide: HTTP_INTERCEPTORS,
      useClass: AuthService,
      multi: true
    },
    WishListApiService,
    WishListGuard,
    WishListItemsResolver,
    WishListItemsArchivedResolver,
    WishListItemsReceivedResolver,
    { provide: LOCALE_ID, useValue: "fr" },
    provideAppInitializer(() => {
      const authService = inject(AuthService);
      // Ne pas bloquer l'affichage si Firebase est lent ou injoignable (mobile) :
      // au-delà de 4 s, l'application démarre, les gardes attendent l'état de connexion.
      return Promise.race([
        authService.init(),
        new Promise<boolean>(resolve => setTimeout(() => resolve(true), 4000))
      ]);
    })
  ]
}).catch(err => console.log(err));
