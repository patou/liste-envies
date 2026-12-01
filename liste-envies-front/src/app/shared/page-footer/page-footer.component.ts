import { Component, OnInit } from "@angular/core";
import { buildInfo } from "../../../environments/build-info";

@Component({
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
