import {
  Component,
  Inject,
  OnInit,
  ChangeDetectorRef
} from "@angular/core";
import {
  MAT_DIALOG_DATA,
  MatDialogRef,
  MatDialogTitle,
  MatDialogClose,
  MatDialogContent
} from "@angular/material/dialog";
import {
  FormBuilder,
  FormGroup,
  Validators,
  FormsModule,
  ReactiveFormsModule
} from "@angular/forms";
import { MatSnackBar } from "@angular/material/snack-bar";
import {
  Auth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  User
} from "@angular/fire/auth";
import { AuthService } from "../../service/auth.service";
import { FirebaseAuthErrorService } from "../../service/firebase-auth-error.service";
import { MatIcon } from "@angular/material/icon";
import { MatIconButton, MatButton } from "@angular/material/button";
import { MatTooltip } from "@angular/material/tooltip";
import { CdkScrollable } from "@angular/cdk/scrolling";
import { MatTabGroup, MatTab } from "@angular/material/tabs";
import {
  MatFormField,
  MatLabel,
  MatInput,
  MatPrefix,
  MatError,
  MatSuffix,
  MatHint
} from "@angular/material/input";
import { MatProgressSpinner } from "@angular/material/progress-spinner";
import { MatDivider } from "@angular/material/list";

@Component({
  selector: "app-login-dialog",
  templateUrl: "./login-dialog.component.html",
  styleUrls: ["./login-dialog.component.scss"],
  imports: [
    MatIcon,
    MatDialogTitle,
    MatIconButton,
    MatDialogClose,
    MatTooltip,
    CdkScrollable,
    MatDialogContent,
    MatTabGroup,
    MatTab,
    FormsModule,
    ReactiveFormsModule,
    MatFormField,
    MatLabel,
    MatInput,
    MatPrefix,
    MatError,
    MatSuffix,
    MatHint,
    MatButton,
    MatProgressSpinner,
    MatDivider
  ]
})
export class LoginDialogComponent implements OnInit {
  loginForm: FormGroup;
  registerForm: FormGroup;
  isResetMode = false;
  isLoading = false;
  hidePassword = true;
  hideRegisterPassword = true;

  // Erreurs pour chaque champ
  emailError: string | null = null;
  passwordError: string | null = null;
  nameError: string | null = null;
  generalError: string | null = null;

  constructor(
    public dialogRef: MatDialogRef<LoginDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { message?: string },
    private auth: Auth,
    private authService: AuthService,
    private fb: FormBuilder,
    private snackBar: MatSnackBar,
    private firebaseAuthErrorService: FirebaseAuthErrorService,
    private cd: ChangeDetectorRef
  ) {
    // Formulaire de connexion
    this.loginForm = this.fb.group({
      email: ["", [Validators.required, Validators.email]],
      password: ["", [Validators.required, Validators.minLength(6)]]
    });

    // Formulaire d'inscription
    this.registerForm = this.fb.group({
      name: [
        "",
        [Validators.required, Validators.minLength(2), Validators.maxLength(50)]
      ],
      email: ["", [Validators.required, Validators.email]],
      password: ["", [Validators.required, Validators.minLength(6)]]
    });
  }

  ngOnInit() {
    // Effacer les erreurs quand l'utilisateur modifie les champs
    this.loginForm.get("email")?.valueChanges.subscribe(() => {
      this.emailError = null;
      this.cd.markForCheck();
      this.generalError = null;
      this.cd.markForCheck();
    });

    this.loginForm.get("password")?.valueChanges.subscribe(() => {
      this.passwordError = null;
      this.cd.markForCheck();
      this.generalError = null;
      this.cd.markForCheck();
    });

    this.registerForm.get("email")?.valueChanges.subscribe(() => {
      this.emailError = null;
      this.cd.markForCheck();
      this.generalError = null;
      this.cd.markForCheck();
    });

    this.registerForm.get("password")?.valueChanges.subscribe(() => {
      this.passwordError = null;
      this.cd.markForCheck();
      this.generalError = null;
      this.cd.markForCheck();
    });

    this.registerForm.get("name")?.valueChanges.subscribe(() => {
      this.nameError = null;
      this.cd.markForCheck();
      this.generalError = null;
      this.cd.markForCheck();
    });
  }

  async signInWithGoogle() {
    try {
      this.isLoading = true;
      this.cd.markForCheck();
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(this.auth, provider);
      this.successCallback(result.user);
    } catch (error) {
      console.error("Erreur lors de la connexion avec Google:", error);
      const errorMessage = this.firebaseAuthErrorService.getErrorMessage(error);
      this.showSnackBar(errorMessage.message);
    } finally {
      this.isLoading = false;
      this.cd.markForCheck();
    }
  }

  async onLogin() {
    if (this.loginForm.invalid) {
      return;
    }

    this.clearErrors();
    this.isLoading = true;
    this.cd.markForCheck();

    try {
      const { email, password } = this.loginForm.value;
      const result = await signInWithEmailAndPassword(
        this.auth,
        email,
        password
      );
      this.successCallback(result.user);
    } catch (error) {
      const errorMessage = this.firebaseAuthErrorService.getErrorMessage(error);
      if (errorMessage.field === "email") {
        this.emailError = errorMessage.message;
        this.cd.markForCheck();
      } else if (errorMessage.field === "password") {
        this.passwordError = errorMessage.message;
        this.cd.markForCheck();
      } else {
        this.generalError = errorMessage.message;
        this.cd.markForCheck();
        this.showSnackBar(errorMessage.message);
      }
    } finally {
      this.isLoading = false;
      this.cd.markForCheck();
    }
  }

  async onRegister() {
    if (this.registerForm.invalid) {
      return;
    }

    this.clearErrors();
    this.isLoading = true;
    this.cd.markForCheck();

    try {
      const { name, email, password } = this.registerForm.value;
      const result = await createUserWithEmailAndPassword(
        this.auth,
        email,
        password
      );

      // Mettre à jour le nom d'affichage
      if (result.user) {
        await updateProfile(result.user, { displayName: name });
        // Le jeton émis à la création n'a pas le nom : on le renouvelle
        await this.authService.refreshUser(result.user);
      }

      this.showSnackBar("Compte créé avec succès !");
      this.successCallback(result.user);
    } catch (error) {
      const errorMessage = this.firebaseAuthErrorService.getErrorMessage(error);
      if (errorMessage.field === "email") {
        this.emailError = errorMessage.message;
        this.cd.markForCheck();
      } else if (errorMessage.field === "password") {
        this.passwordError = errorMessage.message;
        this.cd.markForCheck();
      } else if (errorMessage.field === "name") {
        this.nameError = errorMessage.message;
        this.cd.markForCheck();
      } else {
        this.generalError = errorMessage.message;
        this.cd.markForCheck();
        this.showSnackBar(errorMessage.message);
      }
    } finally {
      this.isLoading = false;
      this.cd.markForCheck();
    }
  }

  async onResetPassword() {
    const email = this.loginForm.get("email")?.value;

    if (!email) {
      this.emailError =
        "Un email est requis pour réinitialiser le mot de passe !";
      return;
    }

    if (!this.loginForm.get("email")?.valid) {
      this.emailError = "S'il vous plaît, mettez une adresse email valide";
      this.cd.markForCheck();
      return;
    }

    this.clearErrors();
    this.isLoading = true;
    this.cd.markForCheck();

    try {
      await sendPasswordResetEmail(this.auth, email);
      this.showSnackBar(
        "Un email vous a été envoyé pour réinitialiser votre mot de passe"
      );
      this.isResetMode = false;
      this.cd.markForCheck();
    } catch (error) {
      const errorMessage = this.firebaseAuthErrorService.getErrorMessage(error);
      if (errorMessage.field === "email") {
        this.emailError = errorMessage.message;
        this.cd.markForCheck();
      } else {
        this.showSnackBar(errorMessage.message);
      }
    } finally {
      this.isLoading = false;
      this.cd.markForCheck();
    }
  }

  switchToResetMode() {
    this.isResetMode = true;
    this.cd.markForCheck();
    this.clearErrors();
  }

  switchToLoginMode() {
    this.isResetMode = false;
    this.cd.markForCheck();
    this.clearErrors();
  }

  onTabChange() {
    this.clearErrors();
    this.loginForm.reset();
    this.registerForm.reset();
  }

  private clearErrors() {
    this.emailError = null;
    this.cd.markForCheck();
    this.passwordError = null;
    this.cd.markForCheck();
    this.nameError = null;
    this.cd.markForCheck();
    this.generalError = null;
    this.cd.markForCheck();
  }

  private showSnackBar(message: string) {
    this.snackBar.open(message, "Fermer", {
      duration: 5000,
      horizontalPosition: "center",
      verticalPosition: "bottom"
    });
  }

  successCallback(signInSuccessData: User | false) {
    this.dialogRef.close(signInSuccessData);
  }
}
