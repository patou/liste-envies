import { EnvironmentProviders, Provider } from "@angular/core";
import {
  provideHttpClient,
  withInterceptorsFromDi,
  withXhr
} from "@angular/common/http";
import { provideMomentDateAdapter } from "@angular/material-moment-adapter";
import { MAT_SNACK_BAR_DEFAULT_OPTIONS } from "@angular/material/snack-bar";
import { provideAnimations } from "@angular/platform-browser/animations";
import { provideRouter } from "@angular/router";
import { provideQuillConfig } from "ngx-quill";
import { routes } from "./app.routes";
import { LatinizePipe } from "./shared/pipes/latinize.pipe";

// Fournisseurs d'interface (anciennement portés par AppRoutingModule, SharedModule
// et MaterialModule, supprimés avec le passage complet en standalone).
export const uiProviders: Array<Provider | EnvironmentProviders> = [
  provideRouter(routes),
  provideAnimations(),
  provideQuillConfig({}),
  provideMomentDateAdapter(),
  provideHttpClient(withXhr(), withInterceptorsFromDi()),
  LatinizePipe,
  {
    provide: MAT_SNACK_BAR_DEFAULT_OPTIONS,
    useValue: { duration: 2500, horizontalPosition: "right" }
  }
];
