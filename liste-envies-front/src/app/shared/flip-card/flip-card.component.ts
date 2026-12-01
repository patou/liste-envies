import {
  Component,
  Input,
  OnInit,
  ChangeDetectionStrategy
} from "@angular/core";
import { NgClass } from "@angular/common";

@Component({
  selector: "app-flip-card",
  templateUrl: "./flip-card.component.html",
  styleUrls: ["./flip-card.component.scss"],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [NgClass]
})
export class FlipCardComponent implements OnInit {
  @Input()
  public flip = false;

  constructor() {}

  ngOnInit() {}
}
