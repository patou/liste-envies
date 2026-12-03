import {
  Component,
  ElementRef,
  HostBinding,
  OnDestroy,
  OnInit,
  ViewEncapsulation,
  booleanAttribute,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  ChangeDetectionStrategy
} from "@angular/core";
import {
  MatAutocompleteSelectedEvent,
  MatAutocompleteTrigger,
  MatAutocomplete,
  MatOption
} from "@angular/material/autocomplete";
import { MatFormFieldControl } from "@angular/material/form-field";
import { MatTableDataSource } from "@angular/material/table";
import {
  ControlValueAccessor,
  UntypedFormBuilder,
  UntypedFormControl,
  NgControl,
  Validators,
  FormsModule,
  ReactiveFormsModule
} from "@angular/forms";
import { UserShare, WishList } from "../../models/WishList";
import { coerceBooleanProperty } from "@angular/cdk/coercion";
import { FocusMonitor } from "@angular/cdk/a11y";
import { Subject } from "rxjs";
import { WishesListQuery } from "../../state/wishes/wishes-list.query";
import * as _ from "lodash";
import { UntilDestroy, untilDestroyed } from "@ngneat/until-destroy";
import {
  MatFormField,
  MatLabel,
  MatInput,
  MatSuffix,
  MatHint,
  MatError
} from "@angular/material/input";
import { MatMiniFabButton, MatIconButton } from "@angular/material/button";
import { MatIcon } from "@angular/material/icon";
import { MatCheckbox } from "@angular/material/checkbox";
import { MatTooltip } from "@angular/material/tooltip";
import {
  MatDivider,
  MatList,
  MatListSubheaderCssMatStyler,
  MatListItem,
  MatListItemAvatar,
  MatListItemTitle,
  MatListItemLine,
  MatListItemMeta
} from "@angular/material/list";
import { NgTemplateOutlet } from "@angular/common";
import { AvatarComponent } from "../avatar/avatar.component";

@UntilDestroy()
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: "app-user-share",
  templateUrl: "./user-share.component.html",
  styleUrls: ["./user-share.component.scss"],
  encapsulation: ViewEncapsulation.None,
  providers: [
    { provide: MatFormFieldControl, useExisting: UserShareComponent }
  ],
  imports: [
    MatFormField,
    MatLabel,
    MatInput,
    FormsModule,
    MatAutocompleteTrigger,
    ReactiveFormsModule,
    MatAutocomplete,
    MatOption,
    MatMiniFabButton,
    MatSuffix,
    MatIcon,
    MatHint,
    MatCheckbox,
    MatTooltip,
    MatError,
    MatDivider,
    MatList,
    MatListSubheaderCssMatStyler,
    NgTemplateOutlet,
    MatListItem,
    MatListItemAvatar,
    MatListItemTitle,
    MatListItemLine,
    MatListItemMeta,
    AvatarComponent,
    MatIconButton
  ]
})
export class UserShareComponent
  implements
    OnInit,
    OnDestroy,
    MatFormFieldControl<UserShare[]>,
    ControlValueAccessor
{
  ngControl = inject(NgControl, { optional: true, self: true });
  private fm = inject(FocusMonitor);
  private elRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private wishlistQuery = inject(WishesListQuery);

  //region Constructor
  static nextId = 0;
  //region MatFormFiels
  readonly autofilled: boolean;

  //endregion
  readonly controlType = "user-share-input";
  readonly errorState: boolean;
  private readonly valueState = signal<UserShare[] | null>(undefined);
  private readonly focusedState = signal(false);
  get focused(): boolean {
    return this.focusedState();
  }
  @HostBinding() id = `html-editor-input-${UserShareComponent.nextId++}`;
  readonly stateChanges: Subject<void> = new Subject<void>();
  describedBy = "";
  addEmailsControl: UntypedFormControl = new UntypedFormControl(
    "",
    Validators.email
  );
  addOwnersControl: UntypedFormControl = new UntypedFormControl(false);
  displayedColumns: string[] = ["infos", "type", "action"];
  private readonly usersState = signal<UserShare[]>([]);
  get users(): UserShare[] {
    return this.usersState();
  }
  public datasource: MatTableDataSource<UserShare> = new MatTableDataSource(
    this.value
  );

  constructor() {
    // Les changements d'entrées préviennent le MatFormField, comme les anciens setters.
    effect(() => {
      this.disabledInput();
      this.placeholderInput();
      this.requiredInput();
      this.stateChanges.next();
    });
    effect(() => {
      const val = this.valueInput();
      if (val !== undefined) {
        untracked(() => (this.value = val));
      }
    });
    const fm = this.fm;
    const elRef = this.elRef;

    fm.monitor(elRef, true)
      .pipe(untilDestroyed(this))
      .subscribe(origin => {
        this.focusedState.set(!!origin);
        this.stateChanges.next();
      });

    if (this.ngControl != null) {
      // Setting the value accessor directly (instead of using
      // the providers) to avoid running into a circular import.
      this.ngControl.valueAccessor = this;
    }
  }

  // Les entrées sont des signaux ; les accesseurs existent car MatFormFieldControl exige
  // des propriétés simples. disabled est aussi modifié par le formulaire (linkedSignal).
  readonly disabledInput = input(false, {
    alias: "disabled",
    transform: booleanAttribute
  });
  private readonly disabledState = linkedSignal(() => this.disabledInput());
  get disabled(): boolean {
    return this.disabledState();
  }

  set disabled(value: boolean) {
    this.disabledState.set(booleanAttribute(value));
    this.stateChanges.next();
  }

  get empty() {
    const value = this.valueState();
    return !value || !value.length;
  }

  readonly placeholderInput = input<string>(
    "Entrez une adresse mail, ou plusieurs séparé par une virgule",
    { alias: "placeholder" }
  );
  get placeholder() {
    return this.placeholderInput();
  }

  readonly requiredInput = input(false, {
    alias: "required",
    transform: booleanAttribute
  });
  get required(): boolean {
    return this.requiredInput();
  }

  get shouldLabelFloat() {
    return this.focused || !this.empty;
  }

  // La liste est aussi modifiée en place et par le formulaire : propriété simple,
  // alimentée par l'entrée `value` (effect dans le constructeur).
  readonly valueInput = input<UserShare[] | null>(undefined, {
    alias: "value"
  });
  get value(): UserShare[] | null {
    return this.valueState();
  }

  set value(val: UserShare[] | null) {
    this.valueState.set(val);
    this.triggerChangeValue();
  }

  addUsers() {
    const userToAdd = this.addEmailsControl.value;
    if (userToAdd) {
      const emails: string[] = userToAdd.split(",");
      emails.map((email: string) => {
        this.value = [...this.value, this.createUserShare(email.trim())];
      });

      this.afterAddUsers();
    }
  }

  selectedUsers(autocomplete: MatAutocompleteSelectedEvent) {
    const user: any = autocomplete.option.value;
    this.value = [...this.value, this.createUserShare(user.email, user.name)];
    this.afterAddUsers();
  }

  createUserShare(email: string, name: string = null): UserShare {
    if (!email) {
      return;
    }
    name = name
      ? name
      : email
          .split("@")
          .shift()
          .replace(/[-_.\d]/g, " ")
          .trim();
    const type = this.addOwnersControl.value ? "OWNER" : "SHARED";
    return { email, name, type };
  }

  //region Lifecycle Function
  ngOnInit() {
    if (!this.valueState()) {
      this.valueState.set([]);
    }

    this.wishlistQuery
      .selectAll()
      .pipe(untilDestroyed(this))
      .subscribe((wishLists: WishList[]) => {
        const allUsers = wishLists.reduce<UserShare[]>(
          (userList: UserShare[], wishList: WishList) => {
            // todo find a solution for getting other users
            if (wishList.owners) {
              userList.push(...wishList.owners);
            }

            return userList;
          },
          []
        );
        this.usersState.set(_.uniqBy(allUsers, "email"));
      });
  }

  ngOnDestroy() {
    this.stateChanges.complete();
    this.fm.stopMonitoring(this.elRef);
  }

  setDescribedByIds(ids: string[]) {
    this.describedBy = ids.join(" ");
  }

  onContainerClick(event: MouseEvent) {
    // todo focus input
  }

  // Function to call when the rating changes.
  onChange = (users: UserShare[]) => {};

  // Function to call when the input is touched (when a star is clicked).
  onTouched = () => {};

  //endregion

  //region ValueAccessor

  // Update the model and changes needed for the view here.
  writeValue(users: UserShare[]): void {
    if (!users) {
      return;
    }
    this.value = [...users];
  }

  // Save the function as a property to call later here.
  registerOnChange(fn: (users: UserShare[]) => void): void {
    this.onChange = fn;
  }

  // Allows Angular to update the model (rating).

  // Save the function as a property to call later here.
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  // Allows Angular to register a function to call when the model (rating) changes.

  // Allows Angular to disable the input.
  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
  }

  // Allows Angular to register a function to call when the input has been touched.

  //endregion
  removeUser(element: UserShare) {
    this.value = this.value.filter(user => user !== element);
  }

  private afterAddUsers() {
    this.addEmailsControl.setValue("");
    this.addOwnersControl.setValue(false);
    this.onTouched();

    this.triggerChangeValue();
  }

  private triggerChangeValue() {
    this.datasource.data = this.value;
    this.onChange(this.value);
    this.stateChanges.next();
  }
}
