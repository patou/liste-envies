import { Component, OnInit, input, output, ChangeDetectionStrategy, signal, effect } from "@angular/core";
import { UrlsEntity } from "../../models/WishItem";
import {
  MatFormField,
  MatLabel,
  MatInput,
  MatSuffix,
  MatError
} from "@angular/material/input";
import { FormsModule } from "@angular/forms";
import { MatIcon } from "@angular/material/icon";
import { MatMiniFabButton } from "@angular/material/button";
import {
  MatChipListbox,
  MatChipOption,
  MatChipRemove
} from "@angular/material/chips";
import { MatTooltip } from "@angular/material/tooltip";
import { LecturePageEtatComponent, EtatLecturePage } from "../lecture-page-etat/lecture-page-etat.component";

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: "app-links-form",
  templateUrl: "./links-form.component.html",
  styleUrls: ["./links-form.component.scss"],
  imports: [
    MatFormField,
    MatLabel,
    MatInput,
    FormsModule,
    MatIcon,
    MatSuffix,
    MatMiniFabButton,
    MatError,
    MatChipListbox,
    MatChipOption,
    MatTooltip,
    MatChipRemove,
    LecturePageEtatComponent
  ]
})
export class LinksFormComponent implements OnInit {
  public readonly urls = input<UrlsEntity[]>(undefined);

  /** Rendu du chargement / de l'erreur de lecture d'une page, fourni par le parent (même composant et mêmes textes que l'encart). */
  public readonly etatLecture = input<EtatLecturePage>(null);
  public readonly messageLecture = input<string | null>(null);

  public readonly newUrls = signal<UrlsEntity[]>([]);

  public readonly onChange = output<UrlsEntity[]>();

  public readonly addUrlValue = signal("");
  public readonly addUrlName = signal("");

  constructor() {
    // Le parent peut changer la liste de l'extérieur (ex. aperçu d'un lien collé) : le formulaire la suit.
    effect(() => {
      const urls = this.urls();
      this.newUrls.set(urls ? urls.slice(0) : []);
    });
  }

  ngOnInit() {
    const urls = this.urls();
    this.newUrls.set(urls ? urls.slice(0) : []);
  }

  public addLink(url: string, name: string) {
    if (url.length > 0) {
      this.newUrls.update(urls => [...urls, { name: name, url: url }]);
      this.onChange.emit(this.newUrls());
      this.addUrlName.set("");
      this.addUrlValue.set("");
    }
  }
  public removeLink(index: number) {
    this.newUrls.update(urls => urls.filter((_, i) => i !== index));
    this.onChange.emit(this.newUrls());
  }

  onChangeUrl(url: string) {
    if (this.addUrlName() === "") {
      this.addUrlName.set(this.getHostName(url));
    }
  }

  private getHostName(url) {
    const match = url.match(/:\/\/(www[0-9]?\.)?(.[^/:]+)/i);
    if (
      match != null &&
      match.length > 2 &&
      typeof match[2] === "string" &&
      match[2].length > 0
    ) {
      return match[2];
    } else {
      return "";
    }
  }
}
