import { describe, expect, it } from "vitest";
import { LatinizePipe } from "./latinize.pipe";
import { StripTagsPipe } from "./strip-tags.pipe";
import { TruncatePipe } from "./truncate.pipe";

describe("LatinizePipe", () => {
  const pipe = new LatinizePipe();

  it("retire les accents et la cedille", () => {
    expect(pipe.transform("Noël à Paris, été français")).toBe(
      "Noel a Paris, ete francais"
    );
  });

  it("garde les majuscules accentuées en majuscules", () => {
    expect(pipe.transform("ÉCOLE Ça Ñandú")).toBe("ECOLE Ca Nandu");
  });

  it("laisse intacts ascii et caractères inconnus", () => {
    expect(pipe.transform("abc-123 €")).toBe("abc-123 €");
  });

  it("renvoie les valeurs vides telles quelles", () => {
    expect(pipe.transform("")).toBe("");
    expect(pipe.transform(null as any)).toBeNull();
    expect(pipe.transform(undefined as any)).toBeUndefined();
  });
});

describe("StripTagsPipe", () => {
  const pipe = new StripTagsPipe();

  it("retire les balises html", () => {
    expect(pipe.transform("<p>Bonjour <b>le</b> monde</p>")).toBe(
      "Bonjour le monde"
    );
  });

  it("renvoie une chaîne vide pour une valeur vide", () => {
    expect(pipe.transform("")).toBe("");
    expect(pipe.transform(null as any)).toBe("");
  });
});

describe("TruncatePipe", () => {
  const pipe = new TruncatePipe();

  it("ne tronque pas un texte court", () => {
    expect(pipe.transform("court", 10)).toBe("court");
  });

  it("tronque et ajoute le suffixe par défaut", () => {
    expect(pipe.transform("abcdefghij", 5)).toBe("abcde...");
  });

  it("utilise un suffixe personnalisé", () => {
    expect(pipe.transform("abcdefghij", 5, "…")).toBe("abcde…");
  });

  it("coupe au dernier mot entier avec preserveWords", () => {
    expect(pipe.transform("un deux trois quatre", 10, "...", true)).toBe(
      "un deux..."
    );
  });

  it("garde le mot coupé s'il n'y a pas d'espace", () => {
    expect(pipe.transform("abcdefghijkl", 5, "...", true)).toBe("abcde...");
  });

  it("limite par défaut à 100 caractères", () => {
    const long = "x".repeat(150);
    expect(pipe.transform(long)).toBe("x".repeat(100) + "...");
  });

  it("renvoie une chaîne vide pour une valeur vide", () => {
    expect(pipe.transform("")).toBe("");
    expect(pipe.transform(undefined as any)).toBe("");
  });
});
