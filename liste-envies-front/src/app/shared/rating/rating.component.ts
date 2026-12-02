import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  booleanAttribute,
  effect,
  inject,
  input,
  linkedSignal,
  model
} from "@angular/core";
import { FocusMonitor } from "@angular/cdk/a11y";
import { coerceBooleanProperty } from "@angular/cdk/coercion";
import { MatFormFieldControl } from "@angular/material/form-field";
import { Subject } from "rxjs";
import { NgTemplateOutlet } from "@angular/common";
import { MatIconButton } from "@angular/material/button";
import { MatIcon } from "@angular/material/icon";
import { MatTooltip } from "@angular/material/tooltip";

@Component({
  selector: "app-rating",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!readonly) {
      <span class="rating" [class.pointer]="!readonly">
        @for (rate of [1, 2, 3, 4, 5]; track rate) {
          <button
            mat-icon-button
            (click)="selectStar(rate)"
            [color]="rate === value ? 'accent' : 'primary'"
          >
            <ng-container
              *ngTemplateOutlet="iconTemplate; context: { $implicit: rate }"
            />
          </button>
        }
        @if (!readonly) {
          <mat-icon (click)="selectStar(undefined)" class="light"
            >close</mat-icon
          >
        }
      </span>
    }
    @if (readonly) {
      <span>
        <ng-container
          *ngTemplateOutlet="iconTemplate; context: { $implicit: value }"
        />
      </span>
    }

    <ng-template #iconTemplate let-rate>
      @switch (rate) {
        <!-- the same view can be shown in more than one case -->
        @case (1) {
          <mat-icon
            class="rating-icon fa-2x"
            fontSet="fa"
            matTooltip="Cela me ferait rire"
            fontIcon="fa-laugh"
          />
        }
        @case (2) {
          <mat-icon
            class="rating-icon fa-2x"
            fontSet="fa"
            matTooltip="Cela me serait utile"
            fontIcon="fa-toolbox"
          />
        }
        @case (3) {
          <mat-icon
            class="rating-icon fa-2x"
            fontSet="fa"
            matTooltip="Bonne idée"
            fontIcon="fa-lightbulb"
          />
        }
        @case (4) {
          <mat-icon
            class="rating-icon fa-2x"
            fontSet="fa"
            matTooltip="J'aime"
            fontIcon="fa-thumbs-up"
          />
        }
        @case (5) {
          <mat-icon
            class="rating-icon fa-2x"
            fontSet="fa"
            matTooltip="J'adore"
            fontIcon="fa-heart"
          />
        }
      }
    </ng-template>
  `,
  styles: [
    `
      .rating {
        display: flex;
        align-items: center;
      }
      .light {
        color: #eee;
        flex: 0 0 auto;
        width: 24px;
        height: 24px;
        margin-left: 4px;
        line-height: 24px;
        font-size: 24px;
        cursor: pointer;
      }
      .rating-icon:hover {
        color: red;
      }

      .pointer {
        cursor: pointer;
      }
    `
  ],
  providers: [{ provide: MatFormFieldControl, useExisting: RatingComponent }],
  imports: [MatIconButton, NgTemplateOutlet, MatIcon, MatTooltip]
})
export class RatingComponent implements MatFormFieldControl<number>, OnInit {
  private fm = inject(FocusMonitor);
  private elRef = inject(ElementRef);

  static nextId = 0;

  // Les entrées sont des signaux ; les accesseurs ci-dessous existent car MatFormFieldControl
  // exige des propriétés simples (value, placeholder, required, disabled).
  readonly valueModel = model<number | undefined>(undefined, {
    alias: "value"
  });

  stateChanges = new Subject<void>();

  focused = false;

  ngControl = null;

  errorState = false;

  controlType = "my-tel-input";

  id = "rating";

  get value(): number {
    return this.valueModel();
  }
  set value(rate: number) {
    this.valueModel.set(rate);
  }

  get empty() {
    return !this.value;
  }

  get shouldLabelFloat() {
    return true;
  }

  describedBy = "";

  readonly placeholderInput = input<string>(undefined, {
    alias: "placeholder"
  });
  private readonly placeholderState = linkedSignal(() =>
    this.placeholderInput()
  );
  get placeholder() {
    return this.placeholderState();
  }
  set placeholder(plh) {
    this.placeholderState.set(plh);
    this.stateChanges.next();
  }

  readonly requiredInput = input(false, {
    alias: "required",
    transform: booleanAttribute
  });
  private readonly requiredState = linkedSignal(() => this.requiredInput());
  get required() {
    return this.requiredState();
  }
  set required(req) {
    this.requiredState.set(coerceBooleanProperty(req));
    this.stateChanges.next();
  }

  readonly disabledInput = input(false, {
    alias: "disabled",
    transform: booleanAttribute
  });
  private readonly disabledState = linkedSignal(() => this.disabledInput());
  get disabled() {
    return this.disabledState();
  }
  set disabled(dis) {
    this.disabledState.set(coerceBooleanProperty(dis));
    this.stateChanges.next();
  }

  readonly readonlyInput = input(false, {
    alias: "readonly",
    transform: booleanAttribute
  });
  private readonly readonlyState = linkedSignal(() => this.readonlyInput());
  get readonly() {
    return this.readonlyState();
  }
  set readonly(ro) {
    this.readonlyState.set(coerceBooleanProperty(ro));
    this.stateChanges.next();
  }

  constructor() {
    // Les changements d'entrées préviennent le MatFormField, comme les anciens setters.
    effect(() => {
      this.placeholderInput();
      this.requiredInput();
      this.disabledInput();
      this.readonlyInput();
      this.stateChanges.next();
    });
    const fm = this.fm;
    const elRef = this.elRef;

    fm.monitor(elRef.nativeElement, true).subscribe(origin => {
      this.focused = !!origin;
      this.stateChanges.next();
    });
  }

  ngOnDestroy() {
    this.stateChanges.complete();
    this.fm.stopMonitoring(this.elRef.nativeElement);
  }

  setDescribedByIds(ids: string[]) {
    this.describedBy = ids.join(" ");
  }

  onContainerClick(event: MouseEvent) {}

  ngOnInit() {}

  selectStar(rate: number) {
    if (!this.readonly) {
      this.valueModel.set(rate);
    }
  }
}
