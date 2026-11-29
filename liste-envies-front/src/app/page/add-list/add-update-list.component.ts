import { ChangeDetectorRef, Component, OnInit } from "@angular/core";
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
import { Subject } from "rxjs";
import { WishItem } from "../../models/WishItem";
import { DemoService } from "../../state/wishes/demo/demo.service";
import { WishService } from "../../state/wishes/wish.service";
import { WishesListService } from "../../state/wishes/wishes-list.service";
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
  MatHint
} from "@angular/material/input";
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
import { NgClass } from "@angular/common";
import { MatDivider } from "@angular/material/list";
import { MatProgressBar } from "@angular/material/progress-bar";
import { ListComponent } from "../list/list.component";

@UntilDestroy()
@Component({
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
    MatButton,
    MatStepperNext,
    MatRadioGroup,
    MatRadioButton,
    MatCheckbox,
    UserShareComponent,
    MatStepperPrevious,
    MatGridList,
    MatGridTile,
    NgClass,
    MatDivider,
    MatProgressBar,
    ListComponent
  ]
})
export class AddUpdateListComponent implements OnInit {
  isLinear = false;
  nameFormGroup: UntypedFormGroup;
  secondFormGroup: UntypedFormGroup;
  addUsers = new UntypedFormControl([]);
  wishList: WishList = {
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
  };
  demoList: WishList;
  wishListLabel = WishListTypeLabel;
  wishListTypeLabelOrder = WishListTypeLabelOrder;
  previewAs: "OWNER" | "REGISTRER" | "PUBLIC" = "OWNER";
  demoWhishs: Subject<WishItem[]> = new Subject<WishItem[]>();
  startDate = moment({ month: 1 });
  public sending: boolean;
  public wishListFormGroup: UntypedFormGroup;
  public edit: boolean = false;
  // true une fois que la liste complete (avec ses membres) a ete chargee :
  // le resume issu de l'index des listes ne porte pas les utilisateurs (users=null)
  private usersLoadedFromServer: boolean = false;
  // Dernier etat des membres connu du serveur, et vrai si l'utilisateur a
  // modifie les partages depuis : permet de reconcilier sans perdre ni un
  // ajout explicite ni un retrait explicite quand une emission du store arrive.
  private lastServerUsers: UserShare[] = [];
  private usersDirty: boolean = false;

  constructor(
    private _formBuilder: UntypedFormBuilder,
    private latinize: LatinizePipe,
    private demoService: DemoService,
    private wishService: WishService,
    private wishListService: WishesListService,
    private wishesListQuery: WishesListQuery,
    private wishQuery: WishQuery,
    private user: UserQuery,
    private router: Router,
    private cd: ChangeDetectorRef,
    private route: ActivatedRoute
  ) {}

  get wishListTypePicture(): any[] {
    return !!this.wishList.type
      ? WishListTypePicture.filter(value => value.type === this.wishList.type)
      : WishListTypePicture;
  }

  ngOnInit() {
    this.wishListFormGroup = this._formBuilder.group({
      title: ["", Validators.required],
      type: [null],
      name: ["", [Validators.required, Validators.pattern("[a-z-_]+")]],
      picture: [""],
      description: [""],
      privacy: ["PRIVATE"],
      users: [{ value: [] }],
      date: [""],
      owners: this._formBuilder.control([]),
      forceAnonymous: [false]
    });

    this.wishListFormGroup.setValue(this.wishList);

    if (this.wishesListQuery.hasActive()) {
      this.edit = true;

      this.wishesListQuery
        .selectActive()
        .pipe(untilDestroyed(this))
        .subscribe((wishlist: WishList) => {
          // Le resume de liste (index) n'a pas les membres (users=null) : ne
          // jamais laisser un tel resume vider le champ des partages, sinon la
          // sauvegarde planterait (users null) ou effacerait les partages.
          const { users, ...rest } = wishlist;
          this.wishListFormGroup.patchValue(rest);
          if (users != null) {
            this.applyServerUsers(users);
          }
          this.onChanges(wishlist);
          this.cd.markForCheck();
        });

      this.wishListFormGroup.get("users").setValue(this.wishList.users || []);
    } else {
      this.edit = false;

      const owner = this.getOwner();
      if (owner) {
        const users: any[] = [
          ...this.wishListFormGroup.get("users").value,
          owner
        ];
        this.wishListFormGroup.get("users").setValue(users);
      }

      this.wishListFormGroup.setValue(this.wishList);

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

    if (!this.edit) {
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
      .subscribe(value => this.onChanges(value));

    this.changesdemoWish();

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
    this.wishList = wishList;
    this.demoList = { ...this.wishList };
  }

  public onChangePreview($event) {
    this.previewAs = $event.value;
    this.changesdemoWish();
  }

  selectImg(picture: any) {
    this.wishListFormGroup.controls.picture.setValue(picture.picture);
  }

  createorUpdateList() {
    this.sending = true;
    if (this.edit && !this.usersLoadedFromServer) {
      // Les membres n'ont jamais ete charges dans le formulaire : recharger la
      // liste complete pour preserver les partages existants au lieu d'envoyer
      // un users vide (qui les effacerait) ou null (qui ferait echouer l'appel).
      this.wishService
        .getWishListFullInfos(this.wishListFormGroup.getRawValue().name)
        .subscribe({
          next: fullList => {
            this.applyServerUsers(fullList.users || []);
            this.createorUpdateList();
          },
          error: () => {
            this.sending = false;
          }
        });
      return;
    }
    const rawValue: WishList = this.wishListFormGroup.getRawValue();

    if (rawValue.users.length === 0) {
      const owner = this.getOwner();
      rawValue.users = [owner];
    }

    rawValue.owners = rawValue.users.filter(
      userShare => userShare.type === "OWNER"
    );

    this.wishListService.createOrReplace(rawValue).subscribe({
      next: newList => {
        this.sending = false;
        this.usersDirty = false;
        this.lastServerUsers = rawValue.users || [];
        this.router.navigate(["/", newList.name]);
      },
      error: () => {
        this.sending = false;
      }
    });
  }

  private applyServerUsers(serverUsers: UserShare[]) {
    const reconciled = this.reconcileUsers(serverUsers || []);
    this.lastServerUsers = serverUsers || [];
    this.usersLoadedFromServer = true;
    this.wishListFormGroup
      .get("users")
      .setValue(reconciled, { emitEvent: false });
    const same =
      reconciled.length === this.lastServerUsers.length &&
      reconciled.every(u =>
        this.lastServerUsers.some(s => s && s.email === (u && u.email))
      );
    this.usersDirty = !same;
  }

  // Reapplique les ajouts/retraits explicites faits sur le formulaire (par
  // rapport au dernier etat serveur connu) sur une nouvelle emission serveur,
  // pour ne perdre ni un ajout ni un retrait explicite.
  private reconcileUsers(serverUsers: UserShare[]): UserShare[] {
    if (!this.usersDirty) {
      return serverUsers;
    }
    const formUsers: UserShare[] =
      this.wishListFormGroup.get("users").value || [];
    const formEmails = new Set(formUsers.map(u => u && u.email));
    const lastEmails = new Set(
      this.lastServerUsers.map(u => u && u.email)
    );
    const removedEmails = new Set(
      this.lastServerUsers
        .filter(u => u && !formEmails.has(u.email))
        .map(u => u.email)
    );
    const added = formUsers.filter(u => u && !lastEmails.has(u.email));
    const serverEmails = new Set(serverUsers.map(u => u && u.email));
    return [
      ...serverUsers.filter(u => u && !removedEmails.has(u.email)),
      ...added.filter(u => !serverEmails.has(u.email))
    ];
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
        wishlist.privacy,
        this.previewAs,
        wishlist.forceAnonymous
      )
    );
  }
}
