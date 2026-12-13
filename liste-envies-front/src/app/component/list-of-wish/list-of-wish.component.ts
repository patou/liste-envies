import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  afterRenderEffect,
  input,
  inject
} from "@angular/core";
import { WishItem } from "../../models/WishItem";
import { Observable } from "rxjs";
import { DemoQuery } from "../../state/wishes/demo/demo.query";
import { WishService } from "../../state/wishes/wish.service";
import { WishCardComponent } from "../wish-card/wish-card.component";
import { RevealOnScrollDirective } from "../../shared/reveal-on-scroll/reveal-on-scroll.directive";
import { AsyncPipe } from "@angular/common";
import { chargerPolyfillGridLanes } from "../../shared/grid-lanes/grid-lanes";

@Component({
  selector: "app-list-of-wish",
  templateUrl: "./list-of-wish.component.html",
  styleUrls: ["./list-of-wish.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [WishCardComponent, AsyncPipe, RevealOnScrollDirective]
})
export class ListOfWishComponent implements OnInit {
  wishService = inject(WishService);
  demoQuery = inject(DemoQuery);

  public readonly readOnly = input(false);
  public readonly demo = input<boolean>(undefined);

  /** Envie ciblée par un lien de notification : défilée à l'écran, ses commentaires ouverts. */
  public readonly envieAOuvrir = input<string | number | null>(null);

  private element = inject(ElementRef);
  private envieDefilee: string | number | null = null;

  constructor() {
    afterRenderEffect(() => {
      const id = this.envieAOuvrir();
      if (id == null || id === this.envieDefilee) return;
      const carte = this.element.nativeElement.querySelector(`[data-wish-id="${id}"]`);
      if (carte) {
        this.envieDefilee = id;
        carte.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    });
  }

  /** Toutes les envies dans une seule grille masonry (plus de découpage en colonnes). */
  public items$: Observable<WishItem[]>;

  ngOnInit() {
    this.items$ = this.demo()
      ? this.demoQuery.selectAll()
      : (this.wishService.selectAllByFilters({} as any) as Observable<WishItem[]>);
    chargerPolyfillGridLanes();
  }

  trackByFn(index: number, item: WishItem) {
    return item.id;
  }
}
