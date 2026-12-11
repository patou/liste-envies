import { WishListApiService } from "../../service/wish-list-api.service";
import {
  Component,
  OnInit,
  inject,
  ChangeDetectionStrategy,
  signal
} from "@angular/core";
import {
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
  Validators,
  FormsModule,
  ReactiveFormsModule
} from "@angular/forms";
import { UserShare, WishList } from "../../models/WishList";
import { LatinizePipe } from "../../shared/pipes/latinize.pipe";
import { WishItem } from "../../models/WishItem";
import { DemoService } from "../../state/wishes/demo/demo.service";
import { WishService } from "../../state/wishes/wish.service";
import { WishesListService } from "../../state/wishes/wishes-list.service";
import {
  applyServerShareUsers,
  saveListPreservingShares,
  shouldApplyServerUsers
} from "./add-update-list.users";
import { UserQuery } from "../../state/app/user.query";
import { UserState } from "../../state/app/user.store";
import {
  WishListTypeLabel,
  WishListTypeLabelOrder,
  WishListTypePicture
} from "../../models/const";
import { ActivatedRoute, Router } from "@angular/router";
import { UntilDestroy, untilDestroyed } from "@ngneat/until-destroy";
import { debounceTime, filter } from "rxjs/operators";
import { merge } from "rxjs";

import { WishesListQuery } from "../../state/wishes/wishes-list.query";
import { WishQuery } from "../../state/wishes/wish.query";
import moment from "moment";
import {
  MatStepper,
  MatStep,
  MatStepLabel,
  MatStepperNext,
  MatStepperPrevious
} from "@angular/material/stepper";
import {
  MatFormField,
  MatLabel,
  MatInput,
  MatPrefix,
  MatSuffix,
  MatHint,
  MatError
} from "@angular/material/input";
import { ErrorStateMatcher } from "@angular/material/core";
import { MatSelect, MatSelectTrigger } from "@angular/material/select";
import { ListTypeIcon } from "../../shared/list-type-icon/list-type-icon.component";
import { MatOption } from "@angular/material/autocomplete";
import {
  MatDatepickerInput,
  MatDatepickerToggle,
  MatDatepicker
} from "@angular/material/datepicker";
import { HtmlEditorComponent } from "../../shared/html-editor/html-editor.component";
import { MatButton } from "@angular/material/button";
import { MatRadioGroup, MatRadioButton } from "@angular/material/radio";
import { MatCheckbox } from "@angular/material/checkbox";
import { UserShareComponent } from "../../shared/user-share/user-share.component";
import { MatGridList, MatGridTile } from "@angular/material/grid-list";

import { MatDivider } from "@angular/material/list";
import { MatProgressBar } from "@angular/material/progress-bar";
import { ListComponent } from "../list/list.component";

// Le nom d'URL est déduit du titre pendant la saisie : on affiche l'erreur dès qu'il est
// invalide et non vide, sans attendre que le champ soit touché (sinon le bouton « Suivant »
// serait désactivé sans explication).
class NameErrorStateMatcher implements ErrorStateMatcher {
  isErrorState(control: { invalid: boolean; value: unknown } | null): boolean {
    return !!control && control.invalid && !!control.value;
  }
}

@UntilDestroy()
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: "app-add-update-list",
  templateUrl: "./add-update-list.component.html",
  styleUrls: ["./add-update-list.component.scss"],
  imports: [
    FormsModule,
    ReactiveFormsModule,
    MatStepper,
    MatStep,
    MatStepLabel,
    MatFormField,
    MatLabel,
    MatInput,
    MatPrefix,
    MatSelect,
    MatSelectTrigger,
    ListTypeIcon,
    MatOption,
    MatDatepickerInput,
    MatDatepickerToggle,
    MatSuffix,
    MatDatepicker,
    HtmlEditorComponent,
    MatHint,
    MatError,
    MatButton,
    MatStepperNext,
    MatRadioGroup,
    MatRadioButton,
    MatCheckbox,
    UserShareComponent,
    MatStepperPrevious,
    MatGridList,
    MatGridTile,
    MatDivider,
    MatProgressBar,
    ListComponent
  ]
})
export class AddUpdateListComponent implements OnInit {
  private _formBuilder = inject(UntypedFormBuilder);
  private latinize = inject(LatinizePipe);
  private demoService = inject(DemoService);
  private wishListApi = inject(WishListApiService);
  private exemplesApercu: WishItem[] = [];
  readonly erreurApercu = signal(false);
  private wishService = inject(WishService);
  private wishListService = inject(WishesListService);
  private wishesListQuery = inject(WishesListQuery);
  private wishQuery = inject(WishQuery);
  private user = inject(UserQuery);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly nameErrorStateMatcher = new NameErrorStateMatcher();
  isLinear = false;
  nameFormGroup: UntypedFormGroup;
  secondFormGroup: UntypedFormGroup;
  addUsers = new UntypedFormControl([]);
  readonly wishList = signal<WishList>({
    title: "",
    name: "",
    picture: "",
    description: "",
    type: null,
    privacy: "PRIVATE",
    date: 0,
    users: [],
    owners: [],
    forceAnonymous: false
  });
  readonly demoList = signal<WishList | undefined>(undefined);
  wishListLabel = WishListTypeLabel;
  wishListTypeLabelOrder = WishListTypeLabelOrder;
  previewAs: "OWNER" | "REGISTRER" | "LOGGED" | "PUBLIC" = "OWNER";
  startDate = moment({ month: 1 });
  public readonly sending = signal(false);
  public wishListFormGroup: UntypedFormGroup;
  public readonly edit = signal(false);
  // Incrémenté à chaque évènement du formulaire : rend réactives les lectures de son état.
  private readonly formVersion = signal(0);
  // true une fois que la liste complete (avec ses membres) a ete chargee :
  // le resume issu de l'index des listes ne porte pas les utilisateurs (users=null)
  private usersLoadedFromServer: boolean = false;
  // Dernier etat des membres connu du serveur, et vrai si l'utilisateur a
  // modifie les partages depuis : permet de reconcilier sans perdre ni un
  // ajout explicite ni un retrait explicite quand une emission du store arrive.
  private lastServerUsers: UserShare[] = [];
  private usersDirty: boolean = false;

  // Titre et nom d'URL valides : conditionne « Suivant » (étape 1) et la création / mise à jour.
  // En édition le nom est en lecture seule et déjà enregistré : seul le titre est contrôlé.
  get identityInvalid(): boolean {
    const controls = this.wishListFormGroup.controls;
    this.formVersion();
    return controls.title.invalid || (!this.edit() && controls.name.invalid);
  }

  get selectedType(): string | null {
    this.formVersion();
    return this.wishListFormGroup.controls.type.value;
  }

  get wishListTypePicture(): any[] {
    const type = this.selectedType;
    return !!type
      ? WishListTypePicture.filter(value => value.type === type)
      : WishListTypePicture;
  }

  ngOnInit() {
    this.wishListFormGroup = this._formBuilder.group({
      title: ["", Validators.required],
      type: [null],
      name: ["", [Validators.required, Validators.pattern("[a-z0-9_-]+")]],
      picture: [""],
      description: [""],
      privacy: ["PRIVATE"],
      users: [{ value: [] }],
      date: [""],
      owners: this._formBuilder.control([]),
      forceAnonymous: [false]
    });

    this.wishListFormGroup.setValue(this.wishList());
    this.wishListFormGroup.events
      .pipe(untilDestroyed(this))
      .subscribe(() => this.formVersion.update(version => version + 1));

    if (this.wishesListQuery.hasActive()) {
      this.edit.set(true);

      this.wishesListQuery
        .selectActive()
        .pipe(untilDestroyed(this))
        .subscribe((wishlist: WishList) => {
          // Le resume de liste (index) n'a pas les membres (users=null) : ne
          // jamais laisser un tel resume vider le champ des partages, sinon la
          // sauvegarde planterait (users null) ou effacerait les partages.
          const { users, ...rest } = wishlist;
          // Ne jamais écraser un champ que l'utilisateur est en train de modifier : le détail de la
          // liste, chargé au moment de « Mettre à jour », ré-émet la liste du serveur (ancien titre).
          Object.entries(rest).forEach(([champ, valeur]) => {
            const control = this.wishListFormGroup.get(champ);
            if (control && !control.dirty) {
              control.patchValue(valeur);
            }
          });
          if (shouldApplyServerUsers(users)) {
            this.applyServerUsers(users);
          }
          this.onChanges(this.wishListFormGroup.getRawValue());
        });

      this.wishListFormGroup.get("users").setValue(this.wishList().users || []);
    } else {
      this.edit.set(false);

      const owner = this.getOwner();
      if (owner) {
        const users: any[] = [
          ...this.wishListFormGroup.get("users").value,
          owner
        ];
        this.wishListFormGroup.get("users").setValue(users);
      }

      this.wishListFormGroup.setValue(this.wishList());

      const subscribeTitle = this.wishListFormGroup
        .get("title")
        .valueChanges.pipe(
          untilDestroyed(this)
          /*takeUntil(
            this.wishListFormGroup.get(  "name").
              .pipe(filter(value => value === true))
          ) // if field name was changed, do not compute name*/
        )
        .subscribe(value => {
          if (this.wishListFormGroup.get("name").untouched) {
            this.changeName(value);
          } else {
            subscribeTitle.unsubscribe();
          }
        });
    }

    if (!this.edit()) {
      this.user
        .select()
        .pipe(untilDestroyed(this))
        .subscribe((userInfo: UserState) => {
          if (userInfo.user) {
            const owner = {
              email: userInfo.user.email,
              name: userInfo.user.displayName,
              type: "OWNER"
            };
            const users: any[] = [
              ...this.wishListFormGroup.controls.users.value,
              owner
            ];
            this.wishListFormGroup.controls.users.setValue(users);
          }
        });
    }

    this.wishListFormGroup
      .get("users")
      .valueChanges.pipe(untilDestroyed(this))
      .subscribe((changes: UserShare[]) => {
        if (!changes) {
          return;
        }
        // Seules les modifications explicites arrivent ici : les setValue
        // programmes depuis le serveur utilisent emitEvent:false.
        this.usersDirty = true;
        const wishlist: Partial<WishList> = {};
        wishlist.owners = changes.filter(user => user.type === "OWNER");

        this.wishListFormGroup.patchValue(wishlist);
      });

    merge(
      this.wishListFormGroup.get("privacy").valueChanges,
      this.wishListFormGroup.get("forceAnonymous").valueChanges
    )
      .pipe(untilDestroyed(this))
      .subscribe(value => this.changesdemoWish());

    this.wishListFormGroup.valueChanges
      .pipe(untilDestroyed(this), debounceTime(500))
      .subscribe(() => this.onChanges(this.wishListFormGroup.getRawValue()));

    this.demoService.update([]);
    this.onChanges(this.wishListFormGroup.getRawValue());
    this.wishListApi.previewWishes().pipe(untilDestroyed(this)).subscribe({
      next: exemples => {
        this.exemplesApercu = exemples;
        this.changesdemoWish();
      },
      error: () => this.erreurApercu.set(true)
    });

    this.route.queryParams
      .pipe(filter(params => !!params.name))
      .subscribe(params => {
        this.wishListFormGroup.get("title").setValue(params.name);
        this.wishListFormGroup
          .get("name")
          .setValue(this.formatUrlName(params.name));
      });
  }

  changeName(name) {
    if (name && this.wishListFormGroup.controls.name.untouched) {
      this.wishListFormGroup.controls.name.setValue(this.formatUrlName(name));
    }
  }

  public onChanges(wishList) {
    this.wishList.set(wishList);
    this.demoList.set({ ...wishList });
  }

  public onChangePreview(profil: typeof this.previewAs) {
    this.previewAs = profil;
    this.changesdemoWish();
  }

  selectImg(picture: any) {
    this.wishListFormGroup.controls.picture.setValue(picture.picture);
  }

  createorUpdateList() {
    saveListPreservingShares({
      edit: this.edit(),
      usersLoadedFromServer: this.usersLoadedFromServer,
      setSending: sending => {
        this.sending.set(sending);
      },
      loadFullList: () =>
        this.wishService.getWishListFullInfos(
          this.wishListFormGroup.getRawValue().name
        ),
      applyServerUsers: users => this.applyServerUsers(users),
      getRawUsers: () => this.wishListFormGroup.getRawValue().users,
      getOwnerFallback: () => this.getOwner(),
      save: (users, owners) => {
        const rawValue: WishList = this.wishListFormGroup.getRawValue();
        rawValue.users = users;
        rawValue.owners = owners;
        return this.wishListService.createOrReplace(rawValue);
      },
      onSaved: (newList, users) => {
        this.usersDirty = false;
        this.lastServerUsers = users || [];
        this.router.navigate(["/", newList.name]);
      }
    });
  }

  private applyServerUsers(serverUsers: UserShare[]) {
    const result = applyServerShareUsers(
      serverUsers || [],
      this.lastServerUsers,
      this.wishListFormGroup.get("users").value || [],
      this.usersDirty
    );
    this.lastServerUsers = result.lastServerUsers;
    this.usersLoadedFromServer = true;
    this.usersDirty = result.usersDirty;
    this.wishListFormGroup
      .get("users")
      .setValue(result.users, { emitEvent: false });
    this.formVersion.update(version => version + 1);
  }

  private getOwner() {
    const userState = this.user.getValue();

    if (userState.user) {
      return {
        email: userState.user.email,
        name: userState.user.displayName,
        type: "OWNER"
      };
    }
    return null;
  }

  private formatUrlName(name) {
    return this.latinize.transform(
      name.toLowerCase().trim().replace(/ /g, "_")
    );
  }

  private changesdemoWish() {
    const wishlist = this.wishListFormGroup.getRawValue();
    this.demoService.update(
      this.demoService.getWishForPrivacy(
        this.exemplesApercu,
        wishlist.privacy,
        this.previewAs,
        wishlist.forceAnonymous
      )
    );
  }
}
