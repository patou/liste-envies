import {
  Component,
  Input,
  OnInit,
  OnDestroy,
  signal,
  computed,
  inject,
  ChangeDetectionStrategy
} from "@angular/core";
import { EmojiPickerDialogComponent } from "../emoji-picker-dialog/emoji-picker-dialog.component";
import { UrlsEntity, WishItem } from "../../models/WishItem";
import {
  MAT_DIALOG_DATA,
  MatDialogRef,
  MatDialog,
  MatDialogTitle,
  MatDialogContent,
  MatDialogActions
} from "@angular/material/dialog";
import { CdkScrollable } from "@angular/cdk/scrolling";
import {
  MatFormField,
  MatLabel,
  MatInput,
  MatHint,
  MatSuffix,
  MatPrefix
} from "@angular/material/input";
import { FormsModule } from "@angular/forms";
import { MatIcon } from "@angular/material/icon";
import { LecturePageEtatComponent, EtatLecturePage } from "../../shared/lecture-page-etat/lecture-page-etat.component";
import { MatSlideToggle } from "@angular/material/slide-toggle";
import { RatingComponent } from "../../shared/rating/rating.component";
import { HtmlEditorComponent } from "../../shared/html-editor/html-editor.component";
import { ImgFormComponent } from "../../shared/img-form/img-form.component";
import { LinksFormComponent } from "../../shared/links-form/links-form.component";
import { MatButton } from "@angular/material/button";
import { WishListApiService, ApercuLien } from "../../service/wish-list-api.service";
import { EMOJIS_GENERIQUES } from "../../shared/wish-emoji/wish-emoji";
import { emojiSupporte } from "../../shared/wish-emoji/emoji-support";
import { suggestionsEmoji, suggestionsEmojiRapides } from "../../shared/wish-emoji/emoji-suggestions";

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: "app-wish-edit",
  templateUrl: "./wish-edit.component.html",
  styleUrls: ["./wish-edit.component.scss"],
  imports: [
    MatDialogTitle,
    CdkScrollable,
    MatDialogContent,
    MatFormField,
    MatLabel,
    MatInput,
    FormsModule,
    MatHint,
    MatIcon,
    MatSuffix,
    MatPrefix,
    LecturePageEtatComponent,
    MatSlideToggle,
    RatingComponent,
    HtmlEditorComponent,
    ImgFormComponent,
    LinksFormComponent,
    MatDialogActions,
    MatButton
  ]
})
export class WishEditComponent implements OnInit, OnDestroy {
  dialogRef = inject<MatDialogRef<WishEditComponent>>(MatDialogRef);
  data = inject(MAT_DIALOG_DATA);

  public wishItem: WishItem;
  public isAddWhish: boolean;
  /** Emojis proches du texte saisi : le premier est le choix automatique. Mis à jour à la frappe. */
  public readonly suggestions = signal<string[]>([]);
  /** Choix d'emoji manuel (null = automatique) : signal pour que la liste se mette à jour dès le choix, y compris depuis la fenêtre flottante. */
  public readonly choixEmoji = signal<string | null | undefined>(undefined);
  private readonly dialog = inject(MatDialog);
  private readonly api = inject(WishListApiService);
  /** Lien produit collé pour préremplir le formulaire. */
  public lienProduit = "";
  public readonly lectureLienEnCours = signal(false);
  public readonly messageLien = signal<string | null>(null);
  /** Nature du message affiché sous l'encart (erreur de lecture ou peu d'informations). */
  public readonly natureMessageLien = signal<"erreur" | "info" | null>(null);
  /** État affiché par le composant partagé : chargement pendant la lecture, sinon erreur / information. */
  public readonly etatLecture = computed<EtatLecturePage>(() =>
    this.lectureLienEnCours() ? "chargement" : this.natureMessageLien()
  );
  /** Dernier lien lu automatiquement : le même lien n'est pas relu en boucle. */
  private derniereUrlLue = "";
  private minuteurSuggestions: ReturnType<typeof setTimeout> | undefined;
  private versionSuggestions = 0;

  ngOnInit() {
    if (this.data) {
      this.isAddWhish = false;
      this.wishItem = {
        description: "",
        price: "",
        pictures: [],
        urls: [],
        rating: 0,
        ...this.data
      };
    } else {
      this.isAddWhish = true;
      this.wishItem = {
        label: "",
        description: "",
        price: "",
        pictures: [],
        urls: [],
        allreadyGiven: false,
        rating: 0
      };
    }
    this.choixEmoji.set(this.wishItem.emoji);
    this.majSuggestions();
  }

  ngOnDestroy() {
    clearTimeout(this.minuteurSuggestions);
    this.versionSuggestions++;
  }

  /** Recalcule les suggestions : tout de suite avec le dictionnaire, puis avec emojibase (chargé à la demande). */
  majSuggestions() {
    const titre = this.wishItem.label;
    const description = this.wishItem.description;
    const version = ++this.versionSuggestions;
    this.suggestions.set(suggestionsEmojiRapides(titre, description));
    clearTimeout(this.minuteurSuggestions);
    this.minuteurSuggestions = setTimeout(async () => {
      const liste = await suggestionsEmoji(titre, description);
      if (version === this.versionSuggestions) this.suggestions.set(liste);
    }, 250);
  }

  /**
   * Suggestions suivies de quelques emojis génériques, plus le choix manuel actuel s'il n'en fait pas partie
   * (il reste visible et modifiable). Le premier est le choix automatique.
   */
  listeAffichee(): string[] {
    const liste = [...this.suggestions()];
    for (const e of EMOJIS_GENERIQUES) if (!liste.includes(e) && emojiSupporte(e)) liste.push(e);
    const choix = this.choixEmoji();
    if (choix && !liste.includes(choix)) liste.push(choix);
    return liste;
  }

  /** Le premier emoji est sélectionné d'office tant que rien d'autre n'est choisi. */
  estSelectionne(emoji: string, index: number): boolean {
    return index === 0 ? !this.choixEmoji() : this.choixEmoji() === emoji;
  }

  /** Le premier = choix automatique (aucun choix enregistré), les autres sont enregistrés. */
  choisirDansListe(emoji: string, index: number) {
    this.choisirEmoji(index === 0 ? null : emoji);
  }

  /** Collage dans le champ : la valeur n'est dans le modèle qu'au tour suivant, on lit alors. */
  lienColle() {
    setTimeout(() => this.lireLien(true));
  }

  /** Lit la page du lien et préremplit les champs encore vides (ce qui est déjà saisi n'est jamais écrasé). */
  lireLien(auto = false) {
    const url = (this.lienProduit ?? "").trim();
    if (!url || this.lectureLienEnCours()) return;
    // Lecture automatique : seulement pour une adresse plausible, et jamais deux fois de suite pour le même lien.
    if (auto && (url === this.derniereUrlLue || !/^\S+\.\S{2,}$/.test(url))) return;
    this.derniereUrlLue = url;
    this.lectureLienEnCours.set(true);
    this.messageLien.set(null);
    this.natureMessageLien.set(null);
    this.api.apercuLien(url).subscribe({
      next: apercu => {
        this.appliquerApercu(url, apercu);
        this.lectureLienEnCours.set(false);
      },
      error: (err: { error?: { message?: string } }) => {
        // Le serveur explique la cause (site, code HTTP, protection anti-robots...) : on l'affiche telle quelle.
        const cause = err?.error?.message;
        this.messageLien.set(
          (cause ?? "Impossible de lire ce lien.") + " Le lien est ajouté, complète le reste à la main."
        );
        this.natureMessageLien.set("erreur");
        this.ajouterLien(url, undefined);
        this.lectureLienEnCours.set(false);
      }
    });
  }

  private appliquerApercu(url: string, apercu: ApercuLien) {
    const w = this.wishItem;
    const titre = apercu.title?.trim();
    if (!w.label && titre) w.label = titre.length > 30 ? titre.slice(0, 29).trimEnd() + "…" : titre;
    if (!w.description && apercu.description) w.description = apercu.description;
    if (!w.price && apercu.price) w.price = this.prixAffiche(apercu);
    // L'image reste chez le site d'origine : on garde le lien tel quel (repli sur l'emoji si elle ne charge pas).
    if (apercu.image && !w.pictures?.length) w.pictures = [apercu.image];
    this.ajouterLien(apercu.url || url, apercu.siteName);
    this.lienProduit = "";
    this.majSuggestions();
    if (!apercu.title && !apercu.price && !apercu.image) {
      this.messageLien.set("Peu d'informations trouvées sur cette page, complète à la main.");
      this.natureMessageLien.set("info");
    }
  }

  private prixAffiche(apercu: ApercuLien): string {
    if (!apercu.price) return "";
    const symboles: Record<string, string> = { EUR: "€", USD: "$", GBP: "£" };
    const devise = apercu.currency ? (symboles[apercu.currency] ?? apercu.currency) : "";
    return devise ? `${apercu.price} ${devise}` : apercu.price;
  }

  private ajouterLien(url: string, nom: string | undefined) {
    const urls = this.wishItem.urls ?? [];
    if (!urls.some(u => u.url === url)) this.wishItem.urls = [...urls, { url, name: nom || url }];
  }

  cancelEditWish() {
    this.dialogRef.close(null);
  }

  updateEditWish() {
    this.dialogRef.close(this.wishItem);
  }

  /** Ouvre le sélecteur complet (recherche, catégories) dans une fenêtre flottante. */
  ouvrirSelecteur() {
    this.dialog
      .open(EmojiPickerDialogComponent, {
        data: { selection: this.choixEmoji() ?? null },
        width: "420px",
        maxWidth: "96vw",
        autoFocus: false,
        ariaLabel: "Choisir un emoji"
      })
      .afterClosed()
      .subscribe((emoji?: string) => {
        if (emoji) this.choisirEmoji(emoji);
      });
  }

  /** null = choix automatique. */
  choisirEmoji(emoji: string | null) {
    this.choixEmoji.set(emoji);
    this.wishItem.emoji = emoji;
  }

  updatesPictures($event: string[]) {
    this.wishItem.pictures = $event;
  }

  updatesLinks($event: UrlsEntity[]) {
    this.wishItem.urls = $event;
  }
}
