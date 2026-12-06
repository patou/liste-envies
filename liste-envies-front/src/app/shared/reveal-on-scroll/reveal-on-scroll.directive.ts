import { Directive, ElementRef, OnDestroy, OnInit, inject } from "@angular/core";

/** Décalage entre deux cartes révélées dans le même lot (ms), plafonné pour ne pas ralentir. */
export const DECALAGE_MS = 70;
export const DECALAGE_MAX_MS = 600;

// Rang de la carte dans le lot en cours : les cartes révélées au même moment (chargement, gros
// scroll) apparaissent l'une après l'autre au lieu de toutes ensemble.
let rangDansLeLot = 0;
let minuteurLot: ReturnType<typeof setTimeout> | undefined;

/** Remet le lot à zéro (utile aux tests). */
export function reinitialiserLot() {
  rangDansLeLot = 0;
  if (minuteurLot) clearTimeout(minuteurLot);
  minuteurLot = undefined;
}

function prochainDelai(): number {
  const delai = Math.min(rangDansLeLot * DECALAGE_MS, DECALAGE_MAX_MS);
  rangDansLeLot++;
  if (minuteurLot) clearTimeout(minuteurLot);
  minuteurLot = setTimeout(() => {
    rangDansLeLot = 0;
    minuteurLot = undefined;
  }, 120);
  return delai;
}

/**
 * Fait apparaître l'élément en fondu léger quand il entre dans l'écran (au scroll).
 *
 * Sûreté : l'élément reste visible par défaut. Il n'est masqué que si IntersectionObserver
 * existe et que l'utilisateur n'a pas demandé moins d'animations ; il est révélé à l'entrée
 * dans l'écran, et au plus tard après 3 s s'il est déjà dans la fenêtre (observateur muet).
 * Seuls `opacity` et `transform` sont animés, donc la mise en page du masonry (polyfill
 * compris) n'est pas touchée.
 */
@Directive({ selector: "[appRevealOnScroll]" })
export class RevealOnScrollDirective implements OnInit, OnDestroy {
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private observer?: IntersectionObserver;
  private timer?: ReturnType<typeof setTimeout>;

  ngOnInit() {
    if (
      typeof IntersectionObserver === "undefined" ||
      (typeof matchMedia !== "undefined" &&
        matchMedia("(prefers-reduced-motion: reduce)").matches)
    ) {
      return;
    }
    this.el.classList.add("reveal-pending");
    this.observer = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) {
          this.reveal();
        }
      },
      { rootMargin: "0px 0px -40px 0px", threshold: 0.05 }
    );
    this.observer.observe(this.el);
    this.timer = setTimeout(() => {
      const r = this.el.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) {
        this.reveal();
      }
    }, 3000);
  }

  private reveal() {
    this.el.style.transitionDelay = `${prochainDelai()}ms`;
    this.el.classList.remove("reveal-pending");
    this.el.classList.add("reveal-done");
    this.cleanup();
  }

  private cleanup() {
    this.observer?.disconnect();
    this.observer = undefined;
    if (this.timer) clearTimeout(this.timer);
  }

  ngOnDestroy() {
    this.cleanup();
  }
}
