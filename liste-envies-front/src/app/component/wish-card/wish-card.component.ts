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
import { WishItem } from "../../models/WishItem";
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
import { MatCheckbox } from "@angular/material/checkbox";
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
  MatSuffix,
  MatHint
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
    MatCheckbox,
    MatExpansionPanelActionRow,
    MatFormField,
    MatLabel,
    HtmlEditorComponent,
    MatMiniFabButton,
    MatSuffix,
    MatHint,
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
  /** Commentaire destiné aussi aux bénéficiaires de la liste (caché par défaut, pour garder la surprise). */
  public visibleParBeneficiaires: boolean = false;

  /** Un bénéficiaire ne participe pas, mais peut commenter : son commentaire est visible des bénéficiaires et des membres. */
  reponseBeneficiaire(wish: WishItem = this.wishItem()): boolean {
    return wish?.canComment === true && !wish?.canParticipate;
  }

  /** Texte d'aide sous le champ de commentaire (sans espaces parasites au début). */
  aideCommentaire(): string {
    if (this.reponseBeneficiaire()) {
      return "votre commentaire sera visible par les bénéficiaires et les membres de la liste";
    }
    return this.visibleParBeneficiaires
      ? "le commentaire sera visible par les bénéficiaires de la liste"
      : "le commentaire ne sera pas visible pour les bénéficiaires de la liste";
  }

  /** Participants et bénéficiaires peuvent commenter ; l'envie déjà offerte n'a plus de commentaires. */
  commentairesAffiches(): boolean {
    const wish = this.wishItem();
    return !!wish?.canParticipate || this.reponseBeneficiaire(wish);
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
    const type =
      this.reponseBeneficiaire(wishItem) || this.visibleParBeneficiaires
        ? "OWNER"
        : "PRIVATE";
    this.addComment = "";
    this.visibleParBeneficiaires = false;
    this.wishService.comment(
      wishItem.listId,
      wishItem.id,
      {
        text: value,
        type
      },
      wishItem
    );
  }

  ngOnChanges(changes: SimpleChanges): void {}

  ngOnDestroy(): void {}
}
