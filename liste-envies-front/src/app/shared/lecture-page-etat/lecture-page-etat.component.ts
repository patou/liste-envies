import { ChangeDetectionStrategy, Component, input } from "@angular/core";
import { MatIcon } from "@angular/material/icon";
import { MatProgressBar } from "@angular/material/progress-bar";

export type EtatLecturePage = "chargement" | "erreur" | "info" | null;

/**
 * État de la lecture d'une page web (aperçu d'un lien) : chargement avec barre de progression, erreur ou information.
 * Un seul rendu, utilisé partout où l'on lit une page (encart « remplir depuis un lien » et section Liens), avec les mêmes textes.
 * Les couleurs suivent le thème de la liste (variables --theme-primary-*).
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: "app-lecture-page-etat",
  imports: [MatIcon, MatProgressBar],
  template: `
    @switch (etat()) {
      @case ("chargement") {
        <div class="lecture lecture-chargement" role="status" aria-live="polite">
          <div class="lecture-ligne">
            <mat-icon class="lecture-tourne" aria-hidden="true">autorenew</mat-icon>
            <span>Lecture de la page…</span>
          </div>
          <mat-progress-bar mode="indeterminate" aria-label="Lecture de la page en cours"></mat-progress-bar>
        </div>
      }
      @case ("erreur") {
        <div class="lecture lecture-erreur" role="alert">
          <div class="lecture-ligne">
            <mat-icon aria-hidden="true">error_outline</mat-icon>
            <span>{{ message() }}</span>
          </div>
        </div>
      }
      @case ("info") {
        <div class="lecture lecture-info" role="status">
          <div class="lecture-ligne">
            <mat-icon aria-hidden="true">info</mat-icon>
            <span>{{ message() }}</span>
          </div>
        </div>
      }
    }
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .lecture {
        margin: 8px 0;
        font-size: 13px;
      }
      .lecture-ligne {
        display: flex;
        align-items: flex-start;
        gap: 8px;
      }
      .lecture-ligne mat-icon {
        flex: none;
        width: 20px;
        height: 20px;
        font-size: 20px;
      }
      .lecture-chargement {
        color: #3c4043;
      }
      .lecture-chargement mat-progress-bar {
        margin-top: 6px;
        border-radius: 2px;
        --mdc-linear-progress-active-indicator-color: var(--theme-primary-500, #1a73e8);
        --mdc-linear-progress-track-color: var(--theme-primary-100, #d3e3fd);
        --mat-progress-bar-active-indicator-color: var(--theme-primary-500, #1a73e8);
        --mat-progress-bar-track-color: var(--theme-primary-100, #d3e3fd);
      }
      .lecture-erreur {
        color: #b3261e;
      }
      .lecture-info {
        color: #5f6368;
      }
      .lecture-tourne {
        animation: lecture-tourne 1s linear infinite;
      }
      @keyframes lecture-tourne {
        to {
          transform: rotate(360deg);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .lecture-tourne {
          animation: none;
        }
      }
    `
  ]
})
export class LecturePageEtatComponent {
  public readonly etat = input<EtatLecturePage>(null);
  public readonly message = input<string | null>(null);
}
