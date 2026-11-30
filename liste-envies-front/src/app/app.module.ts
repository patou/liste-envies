import { LOCALE_ID, NgModule, provideAppInitializer, inject } from "@angular/core";
import { registerLocaleData } from "@angular/common";
import localeFr from "@angular/common/locales/fr";

import { AppRoutingModule } from "./app-routing.module";

import { AppComponent } from "./app.component";
import { PageComponent } from "./component/page/page.component";
import { HomeComponent } from "./page/home/home.component";
import { SharedModule } from "./shared/shared.module";
import { ListComponent } from "./page/list/list.component";
import { WishListApiService } from "./service/wish-list-api.service";
import { ListOfWishComponent } from "./component/list-of-wish/list-of-wish.component";
import { WishEditComponent } from "./component/wish-edit/wish-edit.component";
import { AddUpdateListComponent } from "./page/add-list/add-update-list.component";
import { HTTP_INTERCEPTORS } from "@angular/common/http";
import { AuthService } from "./service/auth.service";
import { LoginDialogComponent } from "./component/login-dialog/login-dialog.component";
import { WishListGuard } from "./service/wishListResolve";
import { PageNavComponent } from "./component/page-nav/page-nav.component";
import { LayoutModule } from "@angular/cdk/layout";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { MatListModule } from "@angular/material/list";
import { MatSidenavModule } from "@angular/material/sidenav";
import { MAT_SNACK_BAR_DEFAULT_OPTIONS } from "@angular/material/snack-bar";
import { MAT_TOOLTIP_DEFAULT_OPTIONS, MatTooltipDefaultOptions } from "@angular/material/tooltip";
import { MatToolbarModule } from "@angular/material/toolbar";
import { MomentModule } from "ngx-moment";
import "moment/locale/fr";
import { WishListItemsResolver } from "./service/wishListItemsResolve";
// import { AkitaNgDevtools } from "@datorama/akita-ngdevtools";
import { environment } from "../environments/environment";
import { akitaConfig, enableAkitaProdMode } from "@datorama/akita";
import { NotificationsComponent } from "./component/notifications/notifications.component";
import { ReactiveFormsModule } from "@angular/forms";
import { ConnectComponent } from "./page/connect/connect.component";
import { WishListItemsArchivedResolver } from "./service/wishListItemsArchivedResolve";
import { ReceivedComponent } from "./page/received/received.component";
import { WishListItemsReceivedResolver } from "./service/wishListItemsReceivedResolve";
import { provideFirebaseApp } from "@angular/fire/app";
import { provideAuth } from "@angular/fire/auth";
import { provideFirestore } from "@angular/fire/firestore";
import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

akitaConfig({
  resettable: true
});

// the second parameter 'fr' is optional
registerLocaleData(localeFr, "fr");

if (environment.production) {
  enableAkitaProdMode();
}

const app = getApps().length === 0 ? initializeApp(environment.firebaseConfig) : getApp();



@NgModule({
  declarations: [AppComponent],
  imports: [
    AppRoutingModule,
    SharedModule,
    LayoutModule,
    MatToolbarModule,
    MatButtonModule,
    MatSidenavModule,
    MatIconModule,
    MatListModule,
    MomentModule,
    ReactiveFormsModule,
    // environment.production ? [] : AkitaNgDevtools.forRoot()
    PageComponent,
    HomeComponent,
    ListComponent,
    ListOfWishComponent,
    WishEditComponent,
    AddUpdateListComponent,
    LoginDialogComponent,
    PageNavComponent,
    NotificationsComponent,
    ConnectComponent,
    ReceivedComponent
  ],
  providers: [
    provideFirebaseApp(() => app),
    provideAuth(() => getAuth(app)),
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
    {
      provide: MAT_SNACK_BAR_DEFAULT_OPTIONS,
      useValue: { duration: 2500, horizontalPosition: "right" }
    },
    {
      // Sur Android/iOS, matTooltip pose touch-action:none sur son hôte, ce qui empêche
      // de faire défiler en démarrant le geste sur une carte. On désactive ces gestes tactiles
      // (le survol desktop reste actif, l'appui long ne montre plus le tooltip sur mobile).
      provide: MAT_TOOLTIP_DEFAULT_OPTIONS,
      useValue: { touchGestures: "off" } as MatTooltipDefaultOptions
    },
    provideAppInitializer(() => {
      const authService = inject(AuthService);
      // Ne pas bloquer l'affichage si Firebase est lent ou injoignable (mobile) :
      // au-delà de 4 s, l'application démarre, les gardes attendent l'état de connexion.
      return Promise.race([
        authService.init(),
        new Promise<boolean>(resolve => setTimeout(() => resolve(true), 4000))
      ]);
    })
  ],
  bootstrap: [AppComponent]
})
export class AppModule { }
