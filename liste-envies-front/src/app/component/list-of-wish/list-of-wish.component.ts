import {
  ChangeDetectionStrategy,
  Component,
  OnChanges,
  OnInit,
  SimpleChanges,
  input
} from "@angular/core";
import { WishItem } from "../../models/WishItem";
import { transition, trigger, useAnimation } from "@angular/animations";
import { bounceInLeft, fadeInUp } from "ng-animate";
import { MatDialog } from "@angular/material/dialog";
import { WishListApiService } from "../../service/wish-list-api.service";
import { Observable } from "rxjs";
import { WishQuery } from "../../state/wishes/wish.query";
import { DemoQuery } from "../../state/wishes/demo/demo.query";
import { WishService } from "../../state/wishes/wish.service";
import { WishCardComponent } from "../wish-card/wish-card.component";
import { AsyncPipe } from "@angular/common";

declare var Macy;

@Component({
  selector: "app-list-of-wish",
  templateUrl: "./list-of-wish.component.html",
  styleUrls: ["./list-of-wish.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  animations: [
    trigger("animateColumn", [transition("* => *", useAnimation(fadeInUp))]),
    trigger("animateItems", [transition("* => *", useAnimation(bounceInLeft))])
  ],
  imports: [WishCardComponent, AsyncPipe]
})
export class ListOfWishComponent implements OnInit, OnChanges {
  animateItems: any;
  animateColumn: any;

  public readonly list = input<Observable<WishItem[]>>(undefined);

  public readonly nbrColumns = input(3);
  public columns: Observable<WishItem[]>[];

  public readonly demo = input<boolean>(undefined);

  constructor(
    public dialog: MatDialog,
    public wishApi: WishListApiService,
    public wishService: WishService,
    public wishQuery: WishQuery,
    public demoQuery: DemoQuery
  ) {}

  ngOnInit() {
    this.splitObservable();
  }

  ngOnChanges(changes: SimpleChanges): void {}

  trackByFn(index: number, item: WishItem) {
    return item.id;
  }

  trackColumn(index: number, item: Observable<WishItem[]>) {
    return index;
  }

  private splitObservable() {
    if (this.demo()) {
      this.columns = [];
      for (let i = 0; i < this.nbrColumns(); i++) {
        this.columns[i] = this.demoQuery.selectAll({
          filterBy: (wish: WishItem, index: number) =>
            index % this.nbrColumns() === i
        });
      }
    } else {
      this.columns = [];
      for (let i = 0; i < this.nbrColumns(); i++) {
        this.columns[i] = this.wishService.selectAllByFilters({
          filterBy: (wish: WishItem, index: number) =>
            index % this.nbrColumns() === i
        }) as Observable<WishItem[]>;
      }
    }
  }
}
