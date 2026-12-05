import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RevealOnScrollDirective, reinitialiserLot } from "./reveal-on-scroll.directive";

@Component({ imports: [RevealOnScrollDirective], template: `<div appRevealOnScroll>x</div>` })
class HoteComponent {}

describe("RevealOnScrollDirective", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  function monter() {
    const f = TestBed.createComponent(HoteComponent);
    f.detectChanges();
    return { f, div: f.nativeElement.querySelector("div") as HTMLElement };
  }

  it("sans IntersectionObserver : l'élément reste visible (aucune classe)", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const { div } = monter();
    expect(div.classList.contains("reveal-pending")).toBe(false);
  });

  it("mouvement réduit demandé : l'élément reste visible", () => {
    vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const { div } = monter();
    expect(div.classList.contains("reveal-pending")).toBe(false);
  });

  it("masqué puis révélé à l'entrée dans l'écran", () => {
    let cb: any;
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal("IntersectionObserver", class { constructor(c: any) { cb = c; } observe() {} disconnect() {} });
    const { div } = monter();
    expect(div.classList.contains("reveal-pending")).toBe(true);
    cb([{ isIntersecting: true }]);
    expect(div.classList.contains("reveal-pending")).toBe(false);
    expect(div.classList.contains("reveal-done")).toBe(true);
  });

  it("observateur muet : révélé après 3 s s'il est dans la fenêtre", () => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
    const { div } = monter();
    div.getBoundingClientRect = () => ({ top: 10, bottom: 100 }) as DOMRect;
    vi.advanceTimersByTime(3100);
    expect(div.classList.contains("reveal-pending")).toBe(false);
  });
  it("cartes révélées dans le même lot : décalage croissant, plafonné", () => {
    reinitialiserLot();
    const rappels: any[] = [];
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal("IntersectionObserver", class { constructor(c: any) { rappels.push(c); } observe() {} disconnect() {} });
    const delais: number[] = [];
    for (let i = 0; i < 12; i++) {
      const { div } = monter();
      rappels[i]([{ isIntersecting: true }]);
      delais.push(parseInt(div.style.transitionDelay, 10));
    }
    expect(delais.slice(0, 4)).toEqual([0, 70, 140, 210]);
    expect(Math.max(...delais)).toBe(600);
    expect(delais).toEqual([...delais].sort((a, b) => a - b));
  });
});
