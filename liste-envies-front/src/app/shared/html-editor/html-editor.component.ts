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
  output,
  untracked,
  ChangeDetectionStrategy,
  signal
} from "@angular/core";
import { MatFormFieldControl } from "@angular/material/form-field";
import {
  ControlValueAccessor,
  UntypedFormBuilder,
  NgControl,
  FormsModule
} from "@angular/forms";
import { Subject } from "rxjs";
import { FocusMonitor } from "@angular/cdk/a11y";
import { coerceBooleanProperty } from "@angular/cdk/coercion";
import { QuillEditorComponent } from "ngx-quill";

export enum HtmlEditorType {
  FULL = "full",
  LIGHT = "light"
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: "app-html-editor",
  templateUrl: "./html-editor.component.html",
  styleUrls: ["./html-editor.component.scss"],
  encapsulation: ViewEncapsulation.None,
  providers: [
    { provide: MatFormFieldControl, useExisting: HtmlEditorComponent }
  ],
  imports: [QuillEditorComponent, FormsModule]
})
export class HtmlEditorComponent
  implements
    OnInit,
    OnDestroy,
    MatFormFieldControl<string>,
    ControlValueAccessor
{
  ngControl = inject(NgControl, { optional: true, self: true });
  private fm = inject(FocusMonitor);
  private elRef = inject<ElementRef<HTMLElement>>(ElementRef);

  static nextId = 0;

  /** MatFormFieldControl **/
  autofilled: boolean;
  stateChanges: Subject<void> = new Subject<void>();
  @HostBinding() id = `html-editor-input-${HtmlEditorComponent.nextId++}`;
  private _onTouch: () => {};
  private _onChange: (_: string) => {};

  // Les entrées sont des signaux ; les accesseurs existent car MatFormFieldControl exige
  // des propriétés simples. Masquer la barre d'outils hors focus (défaut) ; false = toujours visible.
  readonly hideToolbarInput = input(true, {
    alias: "hideToolbar",
    transform: booleanAttribute
  });
  get hideToolbar(): boolean {
    return this.hideToolbarInput();
  }

  private readonly focusedState = signal(false);
  get focused(): boolean {
    return this.focusedState();
  }
  errorState = false;
  controlType = "html-editor-input";
  describedBy = "";

  get empty() {
    return !this.content;
  }

  get shouldLabelFloat() {
    return this.focused || !this.empty;
  }

  readonly requiredInput = input(false, {
    alias: "required",
    transform: booleanAttribute
  });
  get required(): boolean {
    return this.requiredInput();
  }

  // Modifiable aussi par le formulaire (setDisabledState), d'où le linkedSignal.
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

  // value : alias de content pour MatFormFieldControl
  readonly valueInput = input<string | null>(undefined, { alias: "value" });
  get value(): string | null {
    return this.content;
  }
  set value(val: string | null) {
    this.content = val;
    this.stateChanges.next();
  }

  public readonly contentChange = output<string>();

  readonly placeholderInput = input<string>("Entrez un texte", {
    alias: "placeholder"
  });
  get placeholder() {
    return this.placeholderInput();
  }
  private readonly placeholderCurrentState = signal("");
  get _placeholderCurrent(): string {
    return this.placeholderCurrentState();
  }
  set _placeholderCurrent(value: string) {
    this.placeholderCurrentState.set(value);
  }

  /** custom params **/
  // Dernier texte normalise emis vers le parent : si le parent le renvoie tel quel
  // (liaison [(content)]), il ne faut pas le reinjecter dans Quill.
  private lastEmitted: string | null = null;

  readonly contentInput = input<string | null>("", { alias: "content" });
  private readonly contentState = linkedSignal<string | null, string | null>({
    source: this.contentInput,
    computation: (val, previous) =>
      // Reinjecter dans Quill la valeur normalisee (espaces au lieu de &nbsp;) que l'on
      // vient d'emettre, differente du HTML que Quill a produit, ferait recharger
      // l'editeur a chaque frappe et ramenerait le curseur au debut du texte.
      previous && this.lastEmitted !== null && val === this.lastEmitted
        ? previous.value
        : val
  });
  get content(): string | null {
    return this.contentState();
  }
  set content(val: string | null) {
    if (this.lastEmitted !== null && val === this.lastEmitted) {
      return;
    }
    this.contentState.set(val);
  }

  public readonly type = input<HtmlEditorType>(HtmlEditorType.FULL);

  public theme: string;

  readonly editorHeightInput = input<string>(undefined, {
    alias: "editorHeight"
  });
  // Hauteur par defaut selon le type, si aucune hauteur n'est donnee en entree.
  private readonly heightState = linkedSignal(() => this.editorHeightInput());
  get editorHeight(): string {
    return this.heightState();
  }
  set editorHeight(value: string) {
    this.heightState.set(value);
    this.stateChanges.next();
  }

  public modulesToolbar;

  ngOnInit() {
    switch (this.type()) {
      case HtmlEditorType.LIGHT:
        this.theme = "bubble";
        this.heightState.update(height => height || "90px");
        this.modulesToolbar = {
          toolbar: [
            [
              "bold",
              "italic",
              "blockquote",
              { list: "ordered" },
              { list: "bullet" },
              "clean"
            ]
          ]
        };
        break;

      case HtmlEditorType.FULL:
      default:
        this.theme = "snow";
        this.heightState.update(height => height || "250px");
        this.modulesToolbar = {
          toolbar: [
            [
              "bold",
              "italic",
              "underline",
              "strike",
              "blockquote",
              { list: "ordered" },
              { list: "bullet" },
              { color: [] },
              "clean"
            ]
          ]
        };
        break;
    }
  }

  constructor() {
    // Les changements d'entrées préviennent le MatFormField, comme les anciens setters.
    effect(() => {
      this.hideToolbarInput();
      this.requiredInput();
      this.disabledInput();
      this.placeholderInput();
      this.editorHeightInput();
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

    fm.monitor(elRef, true).subscribe(origin => {
      this.focusedState.set(!!origin);
      if (origin == null) {
        this._placeholderCurrent = "";
      } else {
        this._placeholderCurrent = this.placeholder;
      }
      this.stateChanges.next();
    });

    if (this.ngControl != null) {
      // Setting the value accessor directly (instead of using
      // the providers) to avoid running into a circular import.
      this.ngControl.valueAccessor = this;
    }
  }

  ngOnDestroy() {
    this.stateChanges.complete();
    this.fm.stopMonitoring(this.elRef);
  }

  setDescribedByIds(ids: string[]) {
    this.describedBy = ids.join(" ");
  }

  onContainerClick(event: MouseEvent) {
    this._placeholderCurrent = this.placeholder;
  }

  registerOnChange(fn: any): void {
    this._onChange = fn;
  }

  registerOnTouched(fn: any): void {
    this._onTouch = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
  }

  writeValue(content: string): void {
    this.content = content;
  }

  onChange($event: string) {
    // Quill 2 (getSemanticHTML, utilise par ngx-quill 30) serialise chaque espace
    // ordinaire U+0020 en entite "&nbsp;" : le texte enregistre devient insecable
    // et se coupe au milieu des mots a l'affichage sur petit ecran. On restaure
    // les espaces ordinaires ; une vraie espace insecable (U+00A0) n'est pas
    // emise comme entite par getSemanticHTML et est donc preservee.
    const content = $event ? $event.replace(/&nbsp;/g, " ") : $event;
    // On garde le HTML brut de Quill comme valeur du champ : ngModel ne recharge pas l'editeur
    this.contentState.set($event);
    this.lastEmitted = content;
    this._onChange && this._onChange(content);
    this.contentChange.emit(content);
  }
}
