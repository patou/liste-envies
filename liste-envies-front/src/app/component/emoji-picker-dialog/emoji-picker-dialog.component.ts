import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { MatIconModule } from "@angular/material/icon";
import { emojiSupporte } from "../../shared/wish-emoji/emoji-support";
import {
  EmojiCatalogue,
  GroupeEmoji,
  ajouterRecent,
  chargerCatalogue,
  lireRecents,
  rechercherEmojis
} from "../../shared/wish-emoji/emoji-catalogue";

/**
 * Sélecteur d'emoji complet, en fenêtre flottante : recherche (libellé et mots-clés, en français),
 * barre de catégories, récemment utilisés puis une section par catégorie. La base est chargée à l'ouverture.
 */
@Component({
  selector: "app-emoji-picker-dialog",
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, MatIconModule],
  template: `
    <div class="ep">
      <div class="ep-recherche">
        <mat-icon aria-hidden="true">search</mat-icon>
        <input
          #champ
          type="search"
          class="ep-input"
          placeholder="Rechercher un emoji"
          aria-label="Rechercher un emoji"
          autocomplete="off"
          [ngModel]="requete()"
          (ngModelChange)="requete.set($event)"
          (keydown.enter)="choisirPremier($event)"
          (keydown.arrowDown)="versGrille($event)"
        />
        <button type="button" class="ep-fermer" aria-label="Fermer" (click)="fermer()">
          <mat-icon>close</mat-icon>
        </button>
      </div>
      @if (!recherche()) {
        <div class="ep-categories" role="tablist" aria-label="Catégories">
          @if (recents().length) {
            <button type="button" role="tab" class="ep-cat" [class.actif]="active() === 'recents'" aria-label="Récemment utilisés" title="Récemment utilisés" (click)="aller('recents')">
              <mat-icon>schedule</mat-icon>
            </button>
          }
          @for (g of groupes(); track g.cle) {
            <button type="button" role="tab" class="ep-cat" [class.actif]="active() === g.cle" [attr.aria-label]="g.titre" [title]="g.titre" (click)="aller(g.cle)">
              {{ g.icone }}
            </button>
          }
        </div>
      }
      <div #defilement class="ep-liste" (scroll)="surDefilement()" (keydown)="clavier($event)">
        @if (erreur()) {
          <p class="ep-vide">Impossible de charger les emojis. Réessayez.</p>
        } @else if (!charge()) {
          <p class="ep-vide">Chargement…</p>
        } @else if (recherche()) {
          @if (resultats().length) {
            <div class="ep-grille" role="group" aria-label="Résultats">
              @for (e of resultats(); track e.emoji) {
                <button type="button" class="ep-emoji" [class.selected]="e.emoji === data.selection" [attr.aria-label]="e.libelle" [title]="e.libelle" (click)="choisir(e.emoji)">{{ e.emoji }}</button>
              }
            </div>
          } @else {
            <p class="ep-vide">Aucun emoji ne correspond à « {{ requete() }} ».</p>
          }
        } @else {
          @if (recents().length) {
            <section class="ep-section" data-cle="recents">
              <h6>Récemment utilisés</h6>
              <div class="ep-grille" role="group" aria-label="Récemment utilisés">
                @for (e of recents(); track e) {
                  <button type="button" class="ep-emoji" [class.selected]="e === data.selection" (click)="choisir(e)">{{ e }}</button>
                }
              </div>
            </section>
          }
          @for (g of groupes(); track g.cle) {
            <section class="ep-section" [attr.data-cle]="g.cle">
              <h6>{{ g.titre }}</h6>
              <div class="ep-grille" role="group" [attr.aria-label]="g.titre">
                @for (e of g.emojis; track e.emoji) {
                  <button type="button" class="ep-emoji" [class.selected]="e.emoji === data.selection" [attr.aria-label]="e.libelle" [title]="e.libelle" (click)="choisir(e.emoji)">{{ e.emoji }}</button>
                }
              </div>
            </section>
          }
        }
      </div>
    </div>
  `,
  styles: [
    `
      .ep { display: flex; flex-direction: column; height: min(520px, 80vh); width: 100%; }
      .ep-recherche { display: flex; align-items: center; gap: 8px; margin: 12px 12px 4px; padding: 0 8px 0 12px; border: 1px solid #ccc; border-radius: 24px; height: 44px; flex: none; }
      .ep-recherche:focus-within { border-color: #1976d2; }
      .ep-input { flex: 1; min-width: 0; border: 0; outline: 0; font-size: 16px; background: transparent; }
      .ep-fermer { border: 0; background: transparent; cursor: pointer; display: inline-flex; padding: 4px; border-radius: 50%; }
      .ep-categories { display: flex; justify-content: space-between; padding: 4px 12px 0; border-bottom: 1px solid #e0e0e0; flex: none; }
      .ep-cat { flex: 1 1 0; min-width: 0; padding: 0; height: 44px; font-size: 18px; border: 0; border-bottom: 3px solid transparent; background: transparent; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; filter: grayscale(0.7); }
      .ep-cat.actif { border-bottom-color: #1976d2; filter: none; }
      .ep-liste { flex: 1; overflow-y: auto; padding: 0 12px 12px; position: relative; }
      .ep-section h6 { margin: 12px 0 6px; font-size: 12px; font-weight: 600; color: #5f6368; text-transform: uppercase; position: sticky; top: 0; background: #fff; padding: 4px 0; z-index: 1; }
      .ep-grille { display: grid; grid-template-columns: repeat(auto-fill, minmax(40px, 1fr)); gap: 2px; }
      .ep-emoji { height: 40px; font-size: 24px; line-height: 1; border: 2px solid transparent; border-radius: 8px; background: transparent; cursor: pointer; padding: 0; }
      .ep-emoji:hover, .ep-emoji:focus-visible { background: #eee; outline: 0; }
      .ep-emoji:focus-visible { border-color: #1976d2; }
      .ep-emoji.selected { border-color: #1976d2; background: #e3f2fd; }
      .ep-vide { color: #666; text-align: center; margin: 32px 0; }
    `
  ]
})
export class EmojiPickerDialogComponent implements OnInit {
  private readonly dialogRef = inject<MatDialogRef<EmojiPickerDialogComponent, string>>(MatDialogRef);
  readonly data = inject<{ selection: string | null }>(MAT_DIALOG_DATA);

  readonly champ = viewChild<ElementRef<HTMLInputElement>>("champ");
  readonly defilement = viewChild<ElementRef<HTMLElement>>("defilement");

  readonly groupes = signal<GroupeEmoji[]>([]);
  readonly charge = signal(false);
  readonly erreur = signal(false);
  readonly requete = signal("");
  readonly recents = signal<string[]>(lireRecents().filter(emojiSupporte));
  readonly active = signal<string>("");

  readonly recherche = computed(() => this.requete().trim().length > 0);
  readonly resultats = computed<EmojiCatalogue[]>(() =>
    this.recherche() ? rechercherEmojis(this.groupes(), this.requete()) : []
  );

  ngOnInit() {
    chargerCatalogue()
      .then(g => {
        // Les emojis que l'appareil ne sait pas dessiner (carré barré) ne sont pas proposés.
        this.groupes.set(
          g
            .map(groupe => ({ ...groupe, emojis: groupe.emojis.filter(e => emojiSupporte(e.emoji)) }))
            .filter(groupe => groupe.emojis.length > 0)
        );
        this.charge.set(true);
        this.active.set(this.recents().length ? "recents" : (g[0]?.cle ?? ""));
      })
      .catch(() => this.erreur.set(true));
    setTimeout(() => this.champ()?.nativeElement.focus());
  }

  choisir(emoji: string) {
    ajouterRecent(emoji);
    this.dialogRef.close(emoji);
  }

  choisirPremier(event: Event) {
    event.preventDefault();
    const premier = this.resultats()[0];
    if (premier) this.choisir(premier.emoji);
  }

  fermer() {
    this.dialogRef.close();
  }

  aller(cle: string) {
    const zone = this.defilement()?.nativeElement;
    const section = zone?.querySelector<HTMLElement>(`[data-cle="${cle}"]`);
    if (zone && section) {
      zone.scrollTo({ top: section.offsetTop, behavior: "auto" });
      this.active.set(cle);
    }
  }

  /** Sections mémorisées entre deux événements de défilement, recalculées si le DOM change (chargement du catalogue). */
  private sectionsEnCache: HTMLElement[] = [];

  surDefilement() {
    const zone = this.defilement()?.nativeElement;
    if (!zone || this.recherche()) return;
    // Un querySelectorAll à chaque événement de défilement coûte cher ; les sections ne changent qu'au chargement.
    if (this.sectionsEnCache.length === 0 || !this.sectionsEnCache[0].isConnected) {
      this.sectionsEnCache = Array.from(zone.querySelectorAll<HTMLElement>("section[data-cle]"));
    }
    const sections = this.sectionsEnCache;
    let courante = sections[0]?.dataset["cle"] ?? "";
    for (const s of sections) {
      if (s.offsetTop <= zone.scrollTop + 8) courante = s.dataset["cle"] ?? courante;
    }
    this.active.set(courante);
  }

  versGrille(event: Event) {
    event.preventDefault();
    this.defilement()?.nativeElement.querySelector<HTMLButtonElement>("button.ep-emoji")?.focus();
  }

  /** Flèches : déplacement dans la grille. */
  clavier(event: KeyboardEvent) {
    const cible = event.target as HTMLElement;
    if (!cible.classList.contains("ep-emoji")) return;
    const grille = cible.parentElement;
    if (!grille) return;
    const boutons = Array.from(grille.querySelectorAll<HTMLButtonElement>("button.ep-emoji"));
    const i = boutons.indexOf(cible as HTMLButtonElement);
    const colonnes = boutons.filter(b => b.offsetTop === boutons[0].offsetTop).length || 1;
    const delta: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: colonnes, ArrowUp: -colonnes };
    const d = delta[event.key];
    if (d === undefined) return;
    const suivant = boutons[i + d];
    if (suivant) {
      event.preventDefault();
      suivant.focus();
    } else if (event.key === "ArrowUp" && i < colonnes) {
      event.preventDefault();
      this.champ()?.nativeElement.focus();
    }
  }
}
