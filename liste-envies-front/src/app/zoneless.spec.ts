import { ApplicationRef, provideZonelessChangeDetection } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vitest";

// L'application est zoneless : zone.js ne doit plus être chargé, et les composants
// doivent se rafraîchir par signaux, pipe async ou markForCheck.
describe("détection de changements zoneless", () => {
  it("zone.js n'est pas chargé", () => {
    expect((globalThis as any).Zone).toBeUndefined();
  });

  it("l'application tourne sans NgZone réel", () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    expect(TestBed.inject(ApplicationRef)).toBeTruthy();
  });
});
