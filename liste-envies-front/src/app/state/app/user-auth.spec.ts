import { HttpHeaders, HttpRequest } from "@angular/common/http";
import { provideHttpClient } from "@angular/common/http";
import {
  HttpTestingController,
  provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { provideRouter, Router } from "@angular/router";
import { of } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthService } from "../../service/auth.service";
import { UserAPIService } from "../../service/user-api.service";
import { UserQuery } from "./user.query";
import { UserService } from "./user.service";
import { NotificationsQuery } from "./notifications.query";

describe("AuthService.intercept (jeton Firebase -> API)", () => {
  const call = (req: HttpRequest<any>) => {
    let seen: HttpRequest<any> | undefined;
    AuthService.prototype.intercept.call({}, req, {
      handle: (r: HttpRequest<any>) => ((seen = r), of(null as any))
    } as any);
    return seen!;
  };

  afterEach(() => (AuthService.currentToken = undefined as any));

  it("ajoute Authorization: Bearer quand un jeton existe", () => {
    AuthService.currentToken = "abc";
    expect(call(new HttpRequest("GET", "/api/list/")).headers.get("Authorization")).toBe("Bearer abc");
  });

  it("n'ajoute aucun en-tête sans jeton (visiteur anonyme)", () => {
    expect(call(new HttpRequest("GET", "/api/list/")).headers.has("Authorization")).toBe(false);
  });

  it("conserve les autres en-têtes", () => {
    AuthService.currentToken = "abc";
    const req = new HttpRequest("GET", "/x", { headers: new HttpHeaders({ "X-Test": "1" }) });
    expect(call(req).headers.get("X-Test")).toBe("1");
  });
});

describe("UserService (connexion / déconnexion)", () => {
  let service: UserService;
  let http: HttpTestingController;
  let query: UserQuery;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), UserAPIService]
    });
    service = TestBed.inject(UserService);
    http = TestBed.inject(HttpTestingController);
    query = TestBed.inject(UserQuery);
  });
  afterEach(() => vi.useRealTimers());

  it("login enregistre l'utilisateur et charge ses notifications", async () => {
    const p = service.login({ email: "a@b.fr", displayName: "A" } as any, "tok");
    expect(query.getValue().user?.email).toBe("a@b.fr");
    expect(query.getValue().token).toBe("tok");
    await vi.advanceTimersByTimeAsync(900);
    const req = http.expectOne(r => r.url.includes("a@b.fr"));
    req.flush([{ id: "5", date: 5, message: "m" }]);
    await p;
    expect(TestBed.inject(NotificationsQuery).getCount()).toBe(1);
    service.logout();
  });

  it("logout réinitialise l'utilisateur et revient à l'accueil", async () => {
    const nav = vi.spyOn(TestBed.inject(Router), "navigate").mockResolvedValue(true);
    service["userStore"].update({ user: { email: "a@b.fr" } as any, token: "t" });
    service.logout();
    expect(query.getValue().user).toBeNull();
    expect(query.getValue().token).toBe("");
    expect(nav).toHaveBeenCalledWith(["/"]);
  });
});
