import { createFakeFirebase } from "../../testing/fake-firebase";
import { TestBed } from "@angular/core/testing";
import { Auth } from "@angular/fire/auth";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { MatSnackBar } from "@angular/material/snack-bar";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthService } from "../../service/auth.service";
import { LoginDialogComponent } from "./login-dialog.component";

// Isolation : le vrai SDK Firebase Auth tourne contre un serveur HTTP local (émulateur
// simulé, voir testing/fake-firebase.ts). Aucun appel vers Google, aucune base touchée.
describe("LoginDialogComponent (connexion, inscription, mot de passe oublié)", () => {
  const dialogRef = { close: vi.fn() };
  const snackBar = { open: vi.fn() };
  const authService = { refreshUser: vi.fn().mockResolvedValue(undefined) };
  let cmp: LoginDialogComponent;
  let fixture: any;

  let fake: ReturnType<typeof createFakeFirebase>;
  let auth: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    fake = createFakeFirebase();
    auth = await fake.create();
    fake.backend.accounts.set("a@b.fr", { password: "123456", uid: "u1" });
    vi.spyOn(console, "error").mockImplementation(() => {});
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [LoginDialogComponent, NoopAnimationsModule],
      providers: [
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: { message: "Connecte-toi pour continuer" } },
        { provide: Auth, useValue: auth },
        { provide: AuthService, useValue: authService },
        { provide: MatSnackBar, useValue: snackBar }
      ]
    });
    fixture = TestBed.createComponent(LoginDialogComponent);
    cmp = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(async () => {
    await fake.destroy();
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
    expect(cmp.isLoading()).toBe(false);
    expect(cmp.generalError()).toBeNull();
    expect(dialogRef.close).not.toHaveBeenCalled();
  });


  it("modifier un champ efface l'erreur affichée", async () => {
    cmp.loginForm.setValue({ email: "a@b.fr", password: "mauvais1" });
    await cmp.onLogin();
    cmp.loginForm.get("password")!.setValue("autre123");
    expect(cmp.passwordError()).toBeNull();
    expect(cmp.generalError()).toBeNull();
  });


  it("mot de passe oublié : email requis puis valide", async () => {
    await cmp.onResetPassword();
    expect(cmp.emailError()).toContain("requis");
    cmp.loginForm.get("email")!.setValue("pas-valide");
    await cmp.onResetPassword();
    expect(cmp.emailError()).toContain("valide");
    expect(cmp.isLoading()).toBe(false);
  });



  it("changer d'onglet vide les formulaires", () => {
    cmp.loginForm.setValue({ email: "a@b.fr", password: "123456" });
    cmp.onTabChange();
    expect(cmp.loginForm.get("email")!.value).toBeNull();
  });

  it("connexion réussie : appelle l'API et ferme la boîte avec l'utilisateur", async () => {
    cmp.loginForm.setValue({ email: "a@b.fr", password: "123456" });
    await cmp.onLogin();
    expect(dialogRef.close).toHaveBeenCalledTimes(1);
    expect(dialogRef.close.mock.calls[0][0].email).toBe("a@b.fr");
    expect(fake.backend.calls.some(c => c.endpoint === "signInWithPassword")).toBe(true);
    expect(cmp.isLoading()).toBe(false);
    expect(cmp.generalError() ?? cmp.passwordError() ?? cmp.emailError()).toBeNull();
  });

  it("mauvais mot de passe : erreur affichée, boîte ouverte", async () => {
    cmp.loginForm.setValue({ email: "a@b.fr", password: "mauvais1" });
    await cmp.onLogin();
    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(cmp.passwordError() ?? cmp.generalError()).toBeTruthy();
    fixture.detectChanges();
  });

  it("compte inconnu : erreur sur l'email", async () => {
    cmp.loginForm.setValue({ email: "inconnu@b.fr", password: "123456" });
    await cmp.onLogin();
    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(cmp.emailError() ?? cmp.generalError()).toBeTruthy();
  });

  it("inscription réussie : crée le compte, enregistre le nom, renouvelle le jeton, ferme", async () => {
    cmp.registerForm.setValue({ name: "Marie", email: "marie@x.fr", password: "secret1" });
    await cmp.onRegister();
    expect(fake.backend.accounts.get("marie@x.fr")?.displayName).toBe("Marie");
    expect(authService.refreshUser).toHaveBeenCalledTimes(1);
    expect(dialogRef.close).toHaveBeenCalledTimes(1);
    expect(snackBar.open).toHaveBeenCalledWith("Compte créé avec succès !", "Fermer", expect.anything());
  });

  it("inscription : email déjà utilisé refusé", async () => {
    cmp.registerForm.setValue({ name: "Alice", email: "a@b.fr", password: "secret1" });
    await cmp.onRegister();
    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(cmp.emailError() ?? cmp.generalError()).toBeTruthy();
  });

  it("mot de passe oublié : envoie l'email de réinitialisation et revient à la connexion", async () => {
    cmp.switchToResetMode();
    cmp.loginForm.get("email")!.setValue("a@b.fr");
    await cmp.onResetPassword();
    expect(fake.backend.calls.some(c => c.endpoint === "sendOobCode")).toBe(true);
    expect(cmp.isResetMode()).toBe(false);
    expect(snackBar.open).toHaveBeenCalled();
  });

  it("mot de passe oublié : adresse inconnue signalée", async () => {
    cmp.loginForm.get("email")!.setValue("inconnu@b.fr");
    await cmp.onResetPassword();
    expect(cmp.emailError() ?? snackBar.open.mock.calls.length).toBeTruthy();
  });
});
