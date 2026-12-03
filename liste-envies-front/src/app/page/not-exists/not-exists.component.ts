import {
  Component,
  OnInit,
  inject,
  ChangeDetectionStrategy
} from "@angular/core";
import { AuthService } from "../../service/auth.service";
import { Observable } from "rxjs";
import type { User } from "firebase/auth";
import { LoginPopUpService } from "../../service/login-pop-up.service";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { MatCard } from "@angular/material/card";
import { MatAnchor, MatButton } from "@angular/material/button";
import { MatDivider } from "@angular/material/list";
import { AsyncPipe } from "@angular/common";

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: "app-not-exists",
  templateUrl: "./not-exists.component.html",
  styleUrls: ["./not-exists.component.scss"],
  imports: [MatCard, MatAnchor, RouterLink, MatDivider, MatButton, AsyncPipe]
})
export class NotExistsComponent implements OnInit {
  private auth = inject(AuthService);
  private loginPopUp = inject(LoginPopUpService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  public userAuth: Observable<User | null>;
  name: string;

  ngOnInit(): void {
    this.userAuth = this.auth.user;
    this.name = this.route.snapshot?.queryParamMap.get("name");
  }

  connect() {
    this.loginPopUp.openLoginPopUp().subscribe(result => {
      if (result) {
        this.goToAddList();
      } else {
        this.goToHome();
      }
    });
  }

  goToAddList() {
    this.router.navigate(["/", "addList"], {
      queryParams: { name: this.name }
    });
  }

  goToHome() {
    this.router.navigate(["/"]);
  }
}
