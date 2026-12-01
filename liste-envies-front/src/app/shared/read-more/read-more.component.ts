import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnChanges,
  OnInit,
  SimpleChanges,
  input,
  viewChild,
  inject
} from "@angular/core";
import { debounce } from "lodash-decorators";
import { MatButton } from "@angular/material/button";

@Component({
  selector: "read-more",
  template: `
    <div class="read-more-box" [style.max-height]="currentMaxHeight">
      <p [innerHTML]="content()" #readMoreContent></p>
      @if (hasReadMore) {
        <p class="read-more" [hidden]="opened">
          <br />
          <br />
        </p>
      }
    </div>
    @if (hasReadMore) {
      <div>
        <button
          mat-button
          color="primary"
          (click)="toggleReadMore()"
          [hidden]="!opened"
        >
          {{ textReadLess() }}
        </button>
        <button
          mat-button
          color="accent"
          (click)="toggleReadMore()"
          [hidden]="opened"
        >
          {{ textReadMore() }}
        </button>
      </div>
    }
  `,
  styles: [
    `
      .read-more-box {
        position: relative;
        overflow: hidden;
        -webkit-transition: all 0.3s ease-out; /* Android 2.1+, Chrome 1-25, iOS 3.2-6.1, Safari 3.2-6  */
        transition: all 0.3s ease-out; /* Chrome 26, Firefox 16+, iOS 7+, IE 10+, Opera, Safari 6.1+  */
      }

      .read-more-box .read-more {
        position: absolute;
        bottom: 0;
        left: 0;
        width: 100%;
        text-align: center;
        margin: 0;
        padding: 30px 0;

        /* "transparent" only works here because == rgba(0,0,0,0) */
        background-image: linear-gradient(to bottom, transparent, white);
        transition: all 0.3s ease-out;
      }
    `
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButton]
})
export class ReadMoreComponent implements OnInit, AfterViewInit, OnChanges {
  private el = inject(ElementRef);
  private cdr = inject(ChangeDetectorRef);

  public readonly maxHeight = input<number>(120);
  public currentMaxHeight: string;

  public readonly content = input<string>(undefined);
  public readonly textReadMore = input<string>("voir plus ...");
  public readonly textReadLess = input<string>("voir moins ...");

  readonly readMoreContent = viewChild<ElementRef>("readMoreContent");

  public opened = false;
  public hasReadMore = false;

  ngOnInit() {
    this.currentMaxHeight = this.maxHeight() + "px";
  }

  toggleReadMore() {
    this.opened = !this.opened;
    this.currentMaxHeight = this.opened ? "10000px" : this.maxHeight() + "px";
    this.cdr.detectChanges();
  }

  ngAfterViewInit(): void {
    this.testHeight();
  }

  @debounce(300)
  private testHeight() {
    if (
      this.el.nativeElement.offsetHeight >= this.maxHeight() ||
      this.el.nativeElement.getBoundingClientRect().height >= this.maxHeight()
    ) {
      this.hasReadMore = true;
      this.cdr.detectChanges();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    this.testHeight();
  }
}
