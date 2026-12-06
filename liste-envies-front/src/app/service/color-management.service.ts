import { Injectable } from "@angular/core";
import { Vibrant } from "node-vibrant/browser";

declare const tinycolor: any;

export interface Color {
  name: string;
  hex: string;
  darkContrast: boolean;
}

@Injectable({
  providedIn: "root"
})
export class ColorManagementService {
  private primary: string = "#0288d1";
  private accent: string = "#03a9f4";

  constructor() {
    this.applyDefaultColor();
  }

  applyDefaultColor() {
    this.setColors(this.primary, this.accent);
  }

  setColors(primary, accent) {
    this._applyColor("primary", primary);
    this._applyColor("accent", accent);
    this._applyCommentColors(primary);
  }

  setColorFromUrl(url: string) {
    // Using builder
    Vibrant.from(url)
      .getPalette()
      .then(palette => {
        if (palette && palette.Muted && palette.Vibrant) {
          this.setColors(palette.DarkMuted.hex, palette.Vibrant.hex);
        } else {
          this.applyDefaultColor();
        }
      })
      .catch(() => {
        this.applyDefaultColor();
      });
  }

  private _applyColor(type: string, color: string) {
    const colorPalette = this._computeColors(color);

    for (const colorDeclinaison of colorPalette) {
      const key1 = `--theme-${type}-${colorDeclinaison.name}`;
      const value1 = colorDeclinaison.hex;
      const key2 = `--theme-${type}-contrast-${colorDeclinaison.name}`;
      const value2 = colorDeclinaison.darkContrast
        ? "rgba(black, 0.87)"
        : "white";
      document.documentElement.style.setProperty(key1, value1);
      document.documentElement.style.setProperty(key2, value2);
    }
  }

  /**
   * Couleurs des bulles de commentaires, calculées depuis la couleur de la liste avec les mêmes
   * déclinaisons que la palette (lighten / darken) :
   * - « visible » (le bénéficiaire peut lire) : la couleur de la liste ;
   * - « privé » (entre membres) : sa couleur complémentaire.
   * Le texte est choisi pour rester lisible (contraste WCAG) sur chaque fond.
   */
  private _applyCommentColors(primary: string) {
    const style = document.documentElement.style;
    const groups: [string, string][] = [
      ["visible", tinycolor(primary).toHexString()],
      ["prive", tinycolor(primary).complement().toHexString()]
    ];
    for (const [name, base] of groups) {
      const step = (n: number) => tinycolor(base).lighten(n);
      const dark = (n: number) => tinycolor(base).darken(n);
      const ink = tinycolor.mix(base, "#000", 88);
      const text = (bg: any) =>
        tinycolor.mostReadable(bg, [ink, "#fff"], { includeFallbackColors: true }).toHexString();
      const bubbles: Record<string, any> = {
        bg: step(30),
        border: step(0),
        // Mes bulles : un cran plus soutenu que celles des autres, à partir de leur fond (et non de la
        // couleur de base, qui devenait presque noire pour une liste de couleur sombre).
        "mine-bg": step(30).darken(10),
        "mine-border": step(30).darken(18),
        "label-bg": step(26),
        "mine-label-bg": step(30).darken(20)
      };
      for (const [key, color] of Object.entries(bubbles)) {
        style.setProperty(`--comment-${name}-${key}`, tinycolor(color).toHexString());
      }
      style.setProperty(`--comment-${name}-fg`, text(bubbles["bg"]));
      style.setProperty(`--comment-${name}-mine-fg`, text(bubbles["mine-bg"]));
      style.setProperty(`--comment-${name}-label-fg`, text(bubbles["label-bg"]));
      style.setProperty(`--comment-${name}-mine-label-fg`, text(bubbles["mine-label-bg"]));
    }
  }

  private _computeColors(hex: string): Color[] {
    return [
      this._getColorObject(tinycolor(hex).lighten(52), "50"),
      this._getColorObject(tinycolor(hex).lighten(37), "100"),
      this._getColorObject(tinycolor(hex).lighten(26), "200"),
      this._getColorObject(tinycolor(hex).lighten(12), "300"),
      this._getColorObject(tinycolor(hex).lighten(6), "400"),
      this._getColorObject(tinycolor(hex), "500"),
      this._getColorObject(tinycolor(hex).darken(6), "600"),
      this._getColorObject(tinycolor(hex).darken(12), "700"),
      this._getColorObject(tinycolor(hex).darken(18), "800"),
      this._getColorObject(tinycolor(hex).darken(24), "900"),
      this._getColorObject(tinycolor(hex).lighten(50).saturate(30), "A100"),
      this._getColorObject(tinycolor(hex).lighten(30).saturate(30), "A200"),
      this._getColorObject(tinycolor(hex).lighten(10).saturate(15), "A400"),
      this._getColorObject(tinycolor(hex).lighten(5).saturate(5), "A700")
    ];
  }

  private _getColorObject(value, name): Color {
    const c = tinycolor(value);
    return {
      name: name,
      hex: c.toHexString(),
      darkContrast: c.isLight()
    };
  }
}
