import {
  Component,
  OnInit,
  input
} from "@angular/core";
import { NgClass } from "@angular/common";

@Component({
  selector: "app-flip-card",
  templateUrl: "./flip-card.component.html",
  styleUrls: ["./flip-card.component.scss"],
  imports: [NgClass]
})
export class FlipCardComponent implements OnInit {
  public readonly flip = input(false);

  constructor() {}

  ngOnInit() {}
}
