import { Component, OnInit, ChangeDetectionStrategy } from "@angular/core";
import { buildInfo } from "../../../environments/build-info";

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: "app-page-footer",
  templateUrl: "./page-footer.component.html",
  styleUrls: ["./page-footer.component.scss"]
})
export class PageFooterComponent implements OnInit {
  readonly version = buildInfo.label;
  readonly commit = buildInfo.commit;

  constructor() {}

  ngOnInit() {}
}
