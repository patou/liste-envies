import {
  Component,
  OnInit,
  inject,
  ChangeDetectionStrategy
} from "@angular/core";
import { AuthService } from "../../service/auth.service";
import { UntilDestroy, untilDestroyed } from "@ngneat/until-destroy";
import { UserState } from "../../state/app/user.store";
import { UserQuery } from "../../state/app/user.query";
import { Router } from "@angular/router";
import { LoginPopUpService } from "../../service/login-pop-up.service";
import { Auth, GoogleAuthProvider, signInWithPopup } from "@angular/fire/auth";
import { MatCard } from "@angular/material/card";
import { MatAnchor, MatButton } from "@angular/material/button";
import { MatIcon } from "@angular/material/icon";

@UntilDestroy()
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: "app-connect",
  templateUrl: "./connect.component.html",
  styleUrls: ["./connect.component.scss"],
  imports: [MatCard, MatAnchor, MatButton, MatIcon]
})
export class ConnectComponent implements OnInit {
  private auth = inject(AuthService);
  private fireAuth = inject(Auth);
  private user = inject(UserQuery);
  private router = inject(Router);
  private loginPopUp = inject(LoginPopUpService);

  ngOnInit() {
    this.user
      .select()
      .pipe(untilDestroyed(this))
      .subscribe((userInfo: UserState) => {
        if (userInfo.user) {
          this.router.navigateByUrl("/");
        }
      });
  }

  async signInWithGoogle() {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(this.fireAuth, provider);
    } catch (error) {
      console.error("Erreur lors de la connexion avec Google:", error);
    }
  }

  connect() {
    this.loginPopUp.openLoginPopUp().subscribe(() => {});
  }
}
