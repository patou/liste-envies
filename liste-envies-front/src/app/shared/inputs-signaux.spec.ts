import "../testing/dom-polyfills";
import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { By } from "@angular/platform-browser";
import { describe, expect, it } from "vitest";
import { WishesListStore } from "../state/wishes/wishes-list.store";
import { HtmlEditorComponent } from "./html-editor/html-editor.component";
import { RatingComponent } from "./rating/rating.component";
import { UserShareComponent } from "./user-share/user-share.component";

// Entrées en signaux (input() / model()) des composants qui servent de champ Material :
// les propriétés lues par MatFormFieldControl (value, placeholder, required, disabled...)
// doivent suivre les liaisons du parent.
describe("RatingComponent : entrées en signaux", () => {
  @Component({
    imports: [RatingComponent],
    template: `<app-rating
      [(value)]="note"
      placeholder="Note"
      [readonly]="readonly()"
      [required]="true"
      [disabled]="disabled()"
    />`
  })
  class Host {
    note: number | undefined = 2;
    readonly = signal(false);
    disabled = signal(false);
  }

  function mount() {
    TestBed.resetTestingModule();
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    const rating = f.debugElement.query(By.directive(RatingComponent))
      .componentInstance as RatingComponent;
    return { f, rating };
  }

  it("liaisons du parent : valeur, placeholder, required, readonly, disabled", () => {
    const { f, rating } = mount();
    expect(rating.value).toBe(2);
    expect(rating.placeholder).toBe("Note");
    expect(rating.required).toBe(true);
    expect(rating.readonly).toBe(false);
    expect(rating.disabled).toBe(false);
    f.componentInstance.readonly.set(true);
    f.componentInstance.disabled.set(true);
    f.detectChanges();
    expect(rating.readonly).toBe(true);
    expect(rating.disabled).toBe(true);
  });

  it("liaison bidirectionnelle [(value)] : un clic remonte la note au parent, le parent la redescend", () => {
    const { f, rating } = mount();
    const buttons = (f.nativeElement as HTMLElement).querySelectorAll("button");
    (buttons[3] as HTMLElement).click();
    expect(f.componentInstance.note).toBe(4);
    expect(rating.value).toBe(4);
    f.componentInstance.note = 1;
    f.detectChanges();
    expect(rating.value).toBe(1);
  });
});

describe("HtmlEditorComponent : entrées en signaux", () => {
  @Component({
    imports: [HtmlEditorComponent],
    template: `<app-html-editor
      [(content)]="texte"
      hideToolbar="false"
      editorHeight="150px"
      placeholder="Écrire ici"
      [disabled]="disabled()"
      type="light"
    />`
  })
  class Host {
    texte = signal("<p>un</p>");
    disabled = signal(false);
  }

  it("liaisons du parent : contenu, barre d'outils, hauteur, placeholder, disabled, type", async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [NoopAnimationsModule] });
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    const editor = f.debugElement.query(By.directive(HtmlEditorComponent))
      .componentInstance as HtmlEditorComponent;
    expect(editor.content).toBe("<p>un</p>");
    expect(editor.hideToolbar).toBe(false);
    expect(editor.editorHeight).toBe("150px");
    expect(editor.placeholder).toBe("Écrire ici");
    expect(editor.theme).toBe("bubble");
    expect(editor.disabled).toBe(false);
    f.componentInstance.disabled.set(true);
    f.detectChanges();
    expect(editor.disabled).toBe(true);
    // le parent change le contenu : l'éditeur le suit
    f.componentInstance.texte.set("<p>deux</p>");
    f.detectChanges();
    expect(editor.content).toBe("<p>deux</p>");
    // une frappe remonte au parent par [(content)]
    editor.onChange("<p>trois</p>");
    expect(f.componentInstance.texte()).toBe("<p>trois</p>");
  });
});

describe("UserShareComponent : entrées en signaux", () => {
  @Component({
    imports: [UserShareComponent],
    template: `<app-user-share
      [value]="membres()"
      placeholder="Adresses"
      [required]="true"
      [disabled]="disabled()"
    />`
  })
  class Host {
    membres = signal([{ email: "a@x.fr", name: "A", type: "OWNER" }]);
    disabled = signal(false);
  }

  it("liaisons du parent : membres, placeholder, required, disabled", () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [NoopAnimationsModule] });
    TestBed.inject(WishesListStore).set([] as any);
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    const share = f.debugElement.query(By.directive(UserShareComponent))
      .componentInstance as UserShareComponent;
    expect(share.value!.map(u => u.email)).toEqual(["a@x.fr"]);
    expect(share.placeholder).toBe("Adresses");
    expect(share.required).toBe(true);
    expect(share.disabled).toBe(false);
    f.componentInstance.membres.set([
      { email: "b@x.fr", name: "B", type: "SHARED" }
    ]);
    f.componentInstance.disabled.set(true);
    f.detectChanges();
    expect(share.value!.map(u => u.email)).toEqual(["b@x.fr"]);
    expect(share.datasource.data.map(u => u.email)).toEqual(["b@x.fr"]);
    expect(share.disabled).toBe(true);
  });
});
