import { Component, inject } from "@angular/core";
import { MatIconRegistry } from "@angular/material/icon";
import { WishesListService } from "./state/wishes/wishes-list.service";
import { RouterOutlet } from "@angular/router";

@Component({
  selector: "app-root",
  templateUrl: "./app.component.html",
  styleUrls: ["./app.component.scss"],
  imports: [RouterOutlet]
})
export class AppComponent {
  matIconRegistry = inject(MatIconRegistry);
  private wishesListService = inject(WishesListService);

  title = "app";

  constructor() {
    const matIconRegistry = this.matIconRegistry;

    matIconRegistry.registerFontClassAlias("fa", "fas");
    matIconRegistry.registerFontClassAlias("fas", "fas");
    matIconRegistry.registerFontClassAlias("far", "far");
  }
}
