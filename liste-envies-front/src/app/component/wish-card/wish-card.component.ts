import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  CUSTOM_ELEMENTS_SCHEMA,
  inject,
  Component,
  OnChanges,
  OnDestroy,
  OnInit,
  SimpleChanges,
  ViewChild,
  input,
  computed,
  effect,
  signal
} from "@angular/core";
import { WishComment, WishItem } from "../../models/WishItem";
import { register as registerSwiper } from "swiper/element/bundle";

registerSwiper();
import { WishEditComponent } from "../wish-edit/wish-edit.component";
import { MatDialog } from "@angular/material/dialog";
import {
  animate,
  style,
  transition,
  trigger,
  useAnimation
} from "@angular/animations";
import { WishListApiService } from "../../service/wish-list-api.service";
import { AuthService } from "../../service/auth.service";
import { bounceInUp } from "ng-animate";
import { WishService } from "../../state/wishes/wish.service";
import { WishQuery } from "../../state/wishes/wish.query";
import { Observable } from "rxjs";
import {
  MatCard,
  MatCardHeader,
  MatCardContent,
  MatCardActions
} from "@angular/material/card";
import { AsyncPipe, DatePipe } from "@angular/common";
import { MatProgressBar } from "@angular/material/progress-bar";
import {
  MatIconButton,
  MatMiniFabButton,
  MatButton
} from "@angular/material/button";
import { MatIcon } from "@angular/material/icon";
import { MatSelect, MatSelectTrigger } from "@angular/material/select";
import { MatOption } from "@angular/material/core";
import { MatTooltip } from "@angular/material/tooltip";
import { MatMenuTrigger, MatMenu, MatMenuItem } from "@angular/material/menu";
import { AvatarComponent } from "../../shared/avatar/avatar.component";
import { MatDivider } from "@angular/material/list";
import {
  MatChipOption,
  MatChipListbox,
  MatChipRemove
} from "@angular/material/chips";
import { RatingComponent } from "../../shared/rating/rating.component";
import { ReadMoreComponent } from "../../shared/read-more/read-more.component";
import {
  MatExpansionPanel,
  MatExpansionPanelHeader,
  MatExpansionPanelTitle,
  MatExpansionPanelContent,
  MatExpansionPanelActionRow
} from "@angular/material/expansion";
import { MatBadge } from "@angular/material/badge";
import {
  MatFormField,
  MatLabel,
  MatPrefix,
  MatSuffix,
} from "@angular/material/input";
import { HtmlEditorComponent } from "../../shared/html-editor/html-editor.component";
import { MomentModule } from "ngx-moment";
import { TruncatePipe } from "../../shared/pipes/truncate.pipe";
import {
  couleurFond,
  EMOJI_PAR_DEFAUT,
  emojiPourEnvie
} from "../../shared/wish-emoji/wish-emoji";
import { emojiComplement } from "../../shared/wish-emoji/emoji-complement";
import { emojiSupporte } from "../../shared/wish-emoji/emoji-support";

export type AudienceCommentaire = "PARTICIPANTS" | "ALL" | "OWNERS" | "OFFERS";

/** Anciens noms (PRIVATE, OWNER) d'un commentaire enregistré avant le renommage : PARTICIPANTS et ALL. */
export function audienceCourante(type?: string | null): string | undefined {
  if (type === "PRIVATE") return "PARTICIPANTS";
  if (type === "OWNER") return "ALL";
  return type ?? undefined;
}

@Component({
  selector: "app-wish-card",
  templateUrl: "./wish-card.component.html",
  styleUrls: ["./wish-card.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  animations: [
    trigger("animateWishCard", [
      transition("* => *", useAnimation(bounceInUp)),
      transition(":leave", [
        animate(
          "8s ease-out",
          style({ transform: "translateX(100%) scale(0)", opacity: 0 })
        )
      ])
    ])
  ],
  imports: [
    MatCard,
    MatProgressBar,
    MatCardHeader,
    MatIconButton,
    MatIcon,
    MatTooltip,
    MatMenuTrigger,
    MatMenu,
    MatMenuItem,
    AvatarComponent,
    MatDivider,
    MatChipOption,
    MatCardContent,
    MatChipListbox,
    MatChipRemove,
    RatingComponent,
    ReadMoreComponent,
    MatExpansionPanel,
    MatExpansionPanelHeader,
    MatExpansionPanelTitle,
    MatBadge,
    MatExpansionPanelContent,
    MatSelect,
    MatSelectTrigger,
    MatOption,
    MatExpansionPanelActionRow,
    MatFormField,
    MatLabel,
    HtmlEditorComponent,
    MatMiniFabButton,
    MatPrefix,
    MatSuffix,
    MatCardActions,
    MatButton,
    AsyncPipe,
    DatePipe,
    MomentModule,
    TruncatePipe
  ]
})
export class WishCardComponent implements OnInit, OnChanges, OnDestroy {
  dialog = inject(MatDialog);
  wishApi = inject(WishListApiService);
  wishQuery = inject(WishQuery);
  private wishService = inject(WishService);

  animateWishCard: any;

  public wishItem$: Observable<WishItem>;
  public readonly wishItem = input<WishItem>(undefined);

  readonly readOnly = input<boolean>(undefined);

  /** Ouvre le panneau des commentaires (lien de notification qui cible cette envie). */
  readonly ouvrirCommentaires = input(false);
  readonly emojiSurPhoto = input(true);

  /** Emoji de la tuile des envies sans photo : choix manuel, sinon dictionnaire, sinon données emojibase. */
  private readonly emojiDonnees = signal<string | null>(null);
  readonly emojiBase = computed(() => emojiPourEnvie(this.wishItem() ?? {}));
  readonly emojiTuile = computed(() => {
    const e = this.emojiDonnees() ?? this.emojiBase();
    return emojiSupporte(e) ? e : EMOJI_PAR_DEFAUT;
  });
  readonly couleurTuile = computed(() => couleurFond(this.wishItem()?.label));

  /** Images qui n'ont pas pu se charger : elles sont retirées, et l'emoji prend la place s'il n'en reste aucune. */
  private readonly imagesEnErreur = signal<ReadonlySet<string>>(new Set());
  readonly images = computed(() =>
    (this.wishItem()?.pictures ?? []).filter(p => !this.imagesEnErreur().has(p))
  );

  imageEnErreur(url: string) {
    if (!this.imagesEnErreur().has(url)) this.imagesEnErreur.set(new Set([...this.imagesEnErreur(), url]));
  }

  constructor() {
    // Lien de notification qui cible cette envie : le panneau des commentaires s'ouvre.
    effect(() => {
      if (this.ouvrirCommentaires()) {
        this.commentExpanded = true;
        this.cdr.markForCheck();
      }
    });
    effect(onCleanup => {
      const envie = this.wishItem();
      // L'emoji est affiché au début du titre de toutes les cartes : le complément emojibase sert donc aussi aux cartes avec photo.
      if (!envie?.emoji?.trim() && this.emojiBase() === EMOJI_PAR_DEFAUT) {
        // Si l'envie change avant la fin du chargement, le résultat obsolète est ignoré.
        let obsolete = false;
        onCleanup(() => (obsolete = true));
        emojiComplement(envie?.label, envie?.description).then(e => {
          if (!obsolete) this.emojiDonnees.set(e);
        });
      } else {
        this.emojiDonnees.set(null);
      }
    });
  }
  //@Input() public wishID: number;
  edit = false;

  public index: number = 0;
  private cdr = inject(ChangeDetectorRef);

  onSlideChange(event: Event) {
    const swiper = (event as CustomEvent).detail?.[0];
    if (swiper) {
      this.index = swiper.activeIndex;
      this.cdr.markForCheck();
    }
  }

  public addComment: string = "";

  public toolbar: [
    ["bold", "italic", "underline", "strike"], // toggled buttons
    ["blockquote"],
    [{ list: "ordered" }, { list: "bullet" }],
    ["clean"], // remove formatting button
    ["link", "image", "video"] // link and image, video
  ];
  public commentExpanded: boolean = false;
  /** Qui peut lire le commentaire : membres seuls (défaut, pour garder la surprise), membres et owners, owners seuls. */
  public audienceCommentaire: AudienceCommentaire | null = null;

  /** Commentaire auquel on répond : la réponse copie sa visibilité (calculée par le serveur). */
  public replyingTo: WishComment | null = null;

  reply(comment: WishComment) {
    this.replyingTo = comment;
  }

  cancelReply() {
    this.replyingTo = null;
  }

  /** On peut répondre à un commentaire qui a un identifiant, si l'on peut commenter. */
  canReply(comment: WishComment): boolean {
    return !this.readOnly() && !!comment?.id && this.commentairesAffiches();
  }

  /** Commentaire cité par une réponse, s'il est visible de l'utilisateur. */
  parentOf(comment: WishComment): WishComment | undefined {
    return comment?.replyTo
      ? this.wishItem()?.comments?.find(c => c.id === comment.replyTo)
      : undefined;
  }

  /** Extrait court d'un commentaire (le texte est du HTML) pour la citation. */
  extrait(comment: WishComment | undefined, max = 80): string {
    const texte = (comment?.text ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    return texte.length > max ? texte.slice(0, max - 1) + "…" : texte;
  }

  /** Choix proposés : un bénéficiaire ne peut pas écrire « juste les membres ». */
  audiencesDisponibles(): { valeur: AudienceCommentaire; libelle: string }[] {
    const toutes: { valeur: AudienceCommentaire; libelle: string }[] = [
      { valeur: "PARTICIPANTS", libelle: "Juste les membres" },
      { valeur: "ALL", libelle: "Les membres et les bénéficiaires" },
      { valeur: "OWNERS", libelle: "Juste les bénéficiaires" }
    ];
    if (this.reponseBeneficiaire()) return toutes.filter(a => a.valeur !== "PARTICIPANTS");
    // « Juste ceux qui offrent » : seulement pour qui offre cette envie, jamais pour un bénéficiaire.
    if (this.peutEcrireAuxOffrants()) toutes.push({ valeur: "OFFERS", libelle: "Juste ceux qui offrent" });
    return toutes;
  }

  /** L'utilisateur a indiqué qu'il offre cette envie (et n'est pas bénéficiaire) : il peut écrire à ceux qui offrent. */
  peutEcrireAuxOffrants(wish: WishItem = this.wishItem()): boolean {
    return wish?.userGiven === true && !this.reponseBeneficiaire(wish);
  }

  /** Audience choisie, ou celle par défaut : membres seuls, ou membres et owners pour un bénéficiaire. */
  audienceChoisie(wish: WishItem = this.wishItem()): AudienceCommentaire {
    const choix = this.audienceCommentaire;
    if (this.reponseBeneficiaire(wish)) return choix === "OWNERS" ? "OWNERS" : "ALL";
    if (choix === "OFFERS" && !this.peutEcrireAuxOffrants(wish)) return "PARTICIPANTS";
    return choix ?? "PARTICIPANTS";
  }

  /** Libellé complet d'un choix d'audience (celui du sélecteur). */
  libelleChoix(valeur?: string): string {
    return (
      this.audiencesDisponibles().find(a => a.valeur === valeur)?.libelle ?? this.etiquetteVisibilite(valeur).texte
    );
  }

  /** Audience qui s'appliquera : celle du commentaire cité pour une réponse, sinon le choix du sélecteur. */
  audienceEnCours(): string {
    return this.replyingTo ? (audienceCourante(this.replyingTo.type) ?? "PARTICIPANTS") : this.audienceChoisie();
  }

  /**
   * Avertir quand le commentaire sera visible aussi par les bénéficiaires (membres et bénéficiaires, ou tout le
   * monde) : le plus souvent on ne le veut pas, pour garder la surprise. Inutile pour un bénéficiaire.
   */
  avertirBeneficiaires(): boolean {
    if (this.reponseBeneficiaire()) return false;
    const audience = this.audienceEnCours();
    return audience === "ALL" || audience === "PUBLIC";
  }

  /** Un bénéficiaire ne participe pas, mais peut commenter. */
  reponseBeneficiaire(wish: WishItem = this.wishItem()): boolean {
    return wish?.canComment === true && !wish?.canParticipate;
  }

  /** Les bénéficiaires ne verront pas ce commentaire : message d'info (vert, cadenas). Pas pour un bénéficiaire. */
  infoPrive(): boolean {
    if (this.reponseBeneficiaire()) return false;
    const audience = this.audienceEnCours();
    return audience === "PARTICIPANTS" || audience === "OFFERS";
  }

  /** Qui verra le commentaire : texte du message sous le champ et de l'infobulle de l'icône. */
  aideCommentaire(): string {
    switch (this.audienceEnCours()) {
      case "OWNERS":
        return "visible uniquement des bénéficiaires de la liste (et de vous)";
      case "OFFERS":
        return "visible uniquement de ceux qui offrent cette envie (et de vous), donc pas des bénéficiaires";
      case "ALL":
        return "les membres et les bénéficiaires de la liste verront ce commentaire";
      case "PUBLIC":
        return "tout le monde, bénéficiaires compris, verra ce commentaire";
      default:
        return "visible uniquement des membres de la liste (et de vous), donc pas des bénéficiaires";
    }
  }

  /** Le commentaire est-il de l'utilisateur connecté ? (ses bulles sont à droite) */
  estMonCommentaire(comment: WishComment): boolean {
    const moi = AuthService.currentUser?.email;
    return !!moi && comment?.from?.email === moi;
  }

  /** Couleur de la bulle : « prive » si le bénéficiaire ne peut pas lire, sinon « visible ». */
  couleurBulle(type?: string): "prive" | "visible" {
    const audience = audienceCourante(type);
    return audience === "PARTICIPANTS" || audience === "OFFERS" ? "prive" : "visible";
  }

  /** Étiquette explicite de visibilité affichée dans la bulle. */
  etiquetteVisibilite(type?: string): { texte: string; icone: string } {
    switch (audienceCourante(type)) {
      case "PARTICIPANTS":
        return { texte: "Juste les membres", icone: "lock" };
      case "OFFERS":
        return { texte: "Juste ceux qui offrent", icone: "redeem" };
      case "ALL":
        return { texte: "Membres et bénéficiaires", icone: "groups" };
      case "OWNERS":
        return { texte: "Juste les bénéficiaires", icone: "person" };
      default:
        return { texte: "Tout le monde", icone: "public" };
    }
  }

  /** Libellé court de l'audience d'un commentaire, affiché à côté de sa date. */
  libelleAudience(type?: string): string {
    switch (audienceCourante(type)) {
      case "OWNERS":
        return "bénéficiaires";
      case "OFFERS":
        return "ceux qui offrent";
      case "ALL":
        return "membres et bénéficiaires";
      case "PARTICIPANTS":
        return "membres";
      default:
        return "";
    }
  }

  /** Participants et bénéficiaires peuvent commenter ; l'envie déjà offerte n'a plus de commentaires. */
  commentairesAffiches(): boolean {
    const wish = this.wishItem();
    return (this.readOnly() && !!wish?.comments?.length) || !!wish?.canParticipate || this.reponseBeneficiaire(wish);
  }
  public isActive$: Observable<boolean>;

  ngOnInit() {
    this.subscriveWish();
    this.isActive$ = this.wishService.selectIsActive(this.wishItem().id);
  }

  private subscriveWish() {
    /*if (this.wishID) {
      this.wishItem$ = this.wishQuery.selectEntity(this.wishID);
      // this.wishItem = this.wishQuery.getEntity(this.wishID);
    }*/
  }

  editWish(wishItem: WishItem) {
    this.dialog
      .open(WishEditComponent, {
        width: "auto",
        height: "auto",
        maxHeight: "90%",
        maxWidth: "100%",
        panelClass: "matDialogContent",
        data: wishItem
      })
      .afterClosed()
      .subscribe((result: WishItem) => {
        if (result) {
          this.wishService.update(result.id, result);
        } else {
          this.cancelEditWish();
        }
      });
  }

  cancelEditWish() {
    this.edit = false;
  }

  headerClass(wishItem: WishItem) {
    if (/*wishItem.canSuggest && */ wishItem.given) {
      return "header-danger";
    }
    if (/*wishItem.canSuggest && */ wishItem.allreadyGiven) {
      return "header-warning";
    }
    if (wishItem.canSuggest && wishItem.suggest) {
      return "header-info";
    }
    return "header-success";
  }

  give(wishItem: WishItem) {
    this.wishService.give(wishItem.id, wishItem);
  }

  cancelGive(wishItem: WishItem) {
    this.wishService.cancelGive(wishItem.id, wishItem);
  }

  archive(wishItem: WishItem) {
    this.wishService.archive(wishItem.id, wishItem);
  }

  remove(wishItem: WishItem) {
    this.wishService.remove(wishItem.id, wishItem);
  }

  sendComment(value: string, wishItem: WishItem) {
    if (!value || !value.trim()) {
      return;
    }
    const parent = this.replyingTo;
    // Une réponse copie la visibilité du parent : le serveur l'impose, le type envoyé est celui du parent.
    const type = parent?.id ? ((audienceCourante(parent.type) ?? "PARTICIPANTS") as AudienceCommentaire) : this.audienceChoisie(wishItem);
    const comment: WishComment = { text: value, type };
    if (parent?.id) {
      comment.replyTo = parent.id;
    }
    this.addComment = "";
    this.audienceCommentaire = null;
    this.replyingTo = null;
    this.wishService.comment(wishItem.listId, wishItem.id, comment, wishItem);
  }

  ngOnChanges(changes: SimpleChanges): void {}

  ngOnDestroy(): void {}
}
