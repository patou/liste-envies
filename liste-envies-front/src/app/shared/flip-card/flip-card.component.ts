import {
  Component,
  OnInit,
  input,
  ChangeDetectionStrategy
} from "@angular/core";

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: "app-flip-card",
  templateUrl: "./flip-card.component.html",
  styleUrls: ["./flip-card.component.scss"]
})
export class FlipCardComponent implements OnInit {
  public readonly flip = input(false);

  constructor() {}

  ngOnInit() {}
}
