import { TestBed } from "@angular/core/testing";
import { Auth } from "@angular/fire/auth";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { MatSnackBar } from "@angular/material/snack-bar";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthService } from "../../service/auth.service";
import { LoginDialogComponent } from "./login-dialog.component";

// Le mock de module (vi.mock) n'est pas utilisable avec le builder Angular : les appels
// Firebase passent par les vraies fonctions avec un objet Auth factice, ce qui ne couvre
// que les chemins d'erreur. Les succès (connexion, inscription, reset) restent à tester.
describe("LoginDialogComponent (connexion, inscription, mot de passe oublié)", () => {
  const dialogRef = { close: vi.fn() };
  const snackBar = { open: vi.fn() };
  const authService = { refreshUser: vi.fn().mockResolvedValue(undefined) };
  let cmp: LoginDialogComponent;
  let fixture: any;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [LoginDialogComponent, NoopAnimationsModule],
      providers: [
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: { message: "Connecte-toi pour continuer" } },
        { provide: Auth, useValue: {} },
        { provide: AuthService, useValue: authService },
        { provide: MatSnackBar, useValue: snackBar }
      ]
    });
    fixture = TestBed.createComponent(LoginDialogComponent);
    cmp = fixture.componentInstance;
    fixture.detectChanges();
  });

  it("s'affiche avec ses champs de connexion", () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelectorAll("input").length).toBeGreaterThanOrEqual(2);
    expect(el.textContent).toContain("Connecte-toi pour continuer");
  });

  it("formulaire de connexion : email et mot de passe validés", () => {
    cmp.loginForm.setValue({ email: "pas-un-email", password: "123" });
    expect(cmp.loginForm.invalid).toBe(true);
    cmp.loginForm.setValue({ email: "a@b.fr", password: "123456" });
    expect(cmp.loginForm.valid).toBe(true);
  });

  it("connexion invalide : aucun appel Firebase", async () => {
    await cmp.onLogin();
    expect(dialogRef.close).not.toHaveBeenCalled();
  });





  it("inscription : formulaire invalide refusé sans erreur ni chargement", async () => {
    cmp.registerForm.setValue({ name: "M", email: "m@x.fr", password: "secret1" });
    await cmp.onRegister();
    expect(cmp.isLoading).toBe(false);
    expect(cmp.generalError).toBeNull();
    expect(dialogRef.close).not.toHaveBeenCalled();
  });

  it("connexion avec un Auth inutilisable : erreur affichée, boîte ouverte, chargement terminé", async () => {
    cmp.loginForm.setValue({ email: "a@b.fr", password: "123456" });
    await cmp.onLogin();
    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(cmp.isLoading).toBe(false);
    expect(cmp.passwordError ?? cmp.generalError ?? cmp.emailError).toBeTruthy();
  });

  it("modifier un champ efface l'erreur affichée", async () => {
    cmp.loginForm.setValue({ email: "a@b.fr", password: "123456" });
    await cmp.onLogin();
    cmp.loginForm.get("password")!.setValue("autre123");
    expect(cmp.passwordError).toBeNull();
    expect(cmp.generalError).toBeNull();
  });


  it("mot de passe oublié : email requis puis valide", async () => {
    await cmp.onResetPassword();
    expect(cmp.emailError).toContain("requis");
    cmp.loginForm.get("email")!.setValue("pas-valide");
    await cmp.onResetPassword();
    expect(cmp.emailError).toContain("valide");
    expect(cmp.isLoading).toBe(false);
  });



  it("changer d'onglet vide les formulaires", () => {
    cmp.loginForm.setValue({ email: "a@b.fr", password: "123456" });
    cmp.onTabChange();
    expect(cmp.loginForm.get("email")!.value).toBeNull();
  });
});
