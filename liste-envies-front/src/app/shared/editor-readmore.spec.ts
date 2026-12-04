import "../testing/dom-polyfills";
import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { FormControl, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { By } from "@angular/platform-browser";
import { describe, expect, it, vi } from "vitest";
import { HtmlEditorComponent, HtmlEditorType } from "./html-editor/html-editor.component";
import { ReadMoreComponent } from "./read-more/read-more.component";

describe("HtmlEditorComponent : rendu réel (Quill) dans un formulaire réactif", () => {
  @Component({
    imports: [HtmlEditorComponent, ReactiveFormsModule],
    template: `<app-html-editor [formControl]="ctrl" [type]="type()" [required]="required()"></app-html-editor>`
  })
  class Host {
    ctrl = new FormControl<string | null>("<p>Bonjour</p>");
    type = signal<HtmlEditorType>(HtmlEditorType.FULL);
    required = signal(false);
  }

  async function mount(type = HtmlEditorType.FULL) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [Host, NoopAnimationsModule] });
    const f = TestBed.createComponent(Host);
    f.componentInstance.type.set(type);
    f.detectChanges();
    await f.whenStable();
    // Quill se charge et s'initialise de façon asynchrone, hors du suivi de stabilité
    // de l'application (sans zone.js, whenStable ne l'attend pas) : on attend l'éditeur.
    await vi.waitFor(() => {
      f.detectChanges();
      expect(f.nativeElement.querySelector(".ql-editor")).toBeTruthy();
    });
    const editor = f.debugElement.children[0].componentInstance as HtmlEditorComponent;
    return { f, editor, root: f.nativeElement as HTMLElement };
  }

  it("charge la valeur du formulaire dans l'éditeur Quill et choisit le thème selon le type", async () => {
    const full = await mount(HtmlEditorType.FULL);
    expect(full.editor.theme).toBe("snow");
    expect(full.editor.editorHeight).toBe("250px");
    expect(full.root.querySelector(".ql-editor")!.textContent).toContain("Bonjour");
    const light = await mount(HtmlEditorType.LIGHT);
    expect(light.editor.theme).toBe("bubble");
    expect(light.editor.editorHeight).toBe("90px");
  });

  it("une frappe met à jour le contrôle ; les &nbsp; sont remplacés par des espaces", async () => {
    const { f, editor } = await mount();
    const emitted = vi.fn();
    editor.contentChange.subscribe(emitted);
    editor.onChange("<p>un&nbsp;deux</p>");
    expect(f.componentInstance.ctrl.value).toBe("<p>un deux</p>");
    expect(emitted).toHaveBeenCalledWith("<p>un deux</p>");
  });

  it("la valeur normalisée renvoyée par le parent n'est pas réinjectée (curseur préservé)", async () => {
    const { editor } = await mount();
    editor.onChange("<p>a&nbsp;b</p>");
    const raw = editor.content;
    editor.writeValue("<p>a b</p>");
    expect(editor.content).toBe(raw);
    editor.writeValue("<p>autre</p>");
    expect(editor.content).toBe("<p>autre</p>");
  });

  it("désactivation du contrôle : l'éditeur passe en lecture seule", async () => {
    const { f, editor } = await mount();
    f.componentInstance.ctrl.disable();
    f.detectChanges();
    expect(editor.disabled).toBe(true);
    f.componentInstance.ctrl.enable();
    expect(editor.disabled).toBe(false);
  });

  it("états du champ : vide, étiquette flottante, placeholder au focus, describedBy, destruction", async () => {
    const { f, editor } = await mount();
    expect(editor.empty).toBe(false);
    expect(editor.shouldLabelFloat).toBe(true);
    editor.onContainerClick({} as any);
    expect(editor._placeholderCurrent).toBe("Entrez un texte");
    editor.setDescribedByIds(["x", "y"]);
    expect(editor.describedBy).toBe("x y");
    editor.writeValue("");
    expect(editor.empty).toBe(true);
    expect(editor.shouldLabelFloat).toBe(false);
    expect(editor.required).toBe(false);
    f.componentInstance.required.set(true);
    f.detectChanges();
    expect(editor.required).toBe(true);
    f.destroy();
  });
});

describe("HtmlEditorComponent dans un formulaire parent (non-régression NG01354, Angular 22)", () => {
  @Component({
    imports: [HtmlEditorComponent, ReactiveFormsModule],
    template: `<form [formGroup]="form"><app-html-editor formControlName="description"></app-html-editor></form>`
  })
  class FormHost {
    form = new FormGroup({ description: new FormControl<string | null>("<p>Texte</p>") });
  }

  it("le ngModel interne de Quill ne tente pas de s'enregistrer dans le formulaire parent, et la valeur reste liée", async () => {
    const errors: string[] = [];
    const record = (...a: any[]) => {
      errors.push(a.map(String).join(" "));
    };
    const spy = vi.spyOn(console, "error").mockImplementation(record);
    const spyWarn = vi.spyOn(console, "warn").mockImplementation(record);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [FormHost, NoopAnimationsModule] });
    const f = TestBed.createComponent(FormHost);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    const editor = f.debugElement.query(By.directive(HtmlEditorComponent)).componentInstance as HtmlEditorComponent;
    editor.onChange("<p>Nouveau&nbsp;texte</p>");
    spy.mockRestore();
    spyWarn.mockRestore();
    expect(errors.filter(e => e.includes("NG01354"))).toEqual([]);
    expect(f.componentInstance.form.value.description).toBe("<p>Nouveau texte</p>");
    // le champ interne de Quill n'est pas un contrôle du formulaire parent
    expect(Object.keys(f.componentInstance.form.controls)).toEqual(["description"]);
  });
});

describe("ReadMoreComponent", () => {
  @Component({
    imports: [ReadMoreComponent],
    template: `<read-more [content]="html" [maxHeight]="100"></read-more>`
  })
  class Host {
    html = "<b>long texte</b>";
  }

  function mount(height: number) {
    vi.useFakeTimers();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [Host] });
    // jsdom n'a pas de mise en page : on simule la hauteur mesurée du contenu
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(height);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ height } as any);
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    vi.advanceTimersByTime(400);
    f.detectChanges();
    return f;
  }

  it("contenu court : pas de bouton, contenu affiché en HTML", () => {
    const f = mount(50);
    const root = f.nativeElement as HTMLElement;
    expect(root.querySelector("button")).toBeNull();
    expect(root.querySelector("b")!.textContent).toBe("long texte");
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("contenu long : bouton 'voir plus' puis 'voir moins' ; la hauteur max suit", () => {
    const f = mount(300);
    const root = f.nativeElement as HTMLElement;
    const box = root.querySelector(".read-more-box") as HTMLElement;
    const buttons = () => Array.from(root.querySelectorAll("button")) as HTMLButtonElement[];
    expect(buttons().length).toBe(2);
    expect(box.style.maxHeight).toBe("100px");
    const more = buttons().find(b => b.textContent!.includes("voir plus"))!;
    expect(more.hidden).toBe(false);
    more.click();
    f.detectChanges();
    expect(box.style.maxHeight).toBe("10000px");
    const less = buttons().find(b => b.textContent!.includes("voir moins"))!;
    expect(less.hidden).toBe(false);
    expect(more.hidden).toBe(true);
    less.click();
    f.detectChanges();
    expect(box.style.maxHeight).toBe("100px");
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
});
