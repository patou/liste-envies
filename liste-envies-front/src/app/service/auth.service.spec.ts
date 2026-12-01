import { TestBed } from "@angular/core/testing";
import { Auth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from "@angular/fire/auth";
import { MatDialog } from "@angular/material/dialog";
import { firstValueFrom } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeFirebase } from "../testing/fake-firebase";
import { UserService } from "../state/app/user.service";
import { UserStore } from "../state/app/user.store";
import { WishesListService } from "../state/wishes/wishes-list.service";
import { AuthService } from "./auth.service";

const tick = (ms = 50) => new Promise(r => setTimeout(r, ms));

describe("AuthService (session Firebase, API Identity Toolkit isolée)", () => {
  let fake: ReturnType<typeof createFakeFirebase>;
  let auth: any;
  let service: AuthService;
  const userService = { login: vi.fn(), logout: vi.fn() };
  const lists = { updateAllWishlist: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.spyOn(console, "log").mockImplementation(() => {});
    AuthService.currentUser = null as any;
    AuthService.currentToken = null as any;
    fake = createFakeFirebase();
    auth = await fake.create();
    fake.backend.accounts.set("a@b.fr", { password: "123456", uid: "u1", displayName: "Alice" });
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        { provide: Auth, useValue: auth },
        { provide: MatDialog, useValue: {} },
        { provide: UserService, useValue: userService },
        { provide: WishesListService, useValue: lists }
      ]
    });
    service = TestBed.inject(AuthService);
    await service.init();
  });

  afterEach(async () => {
    await signOut(auth).catch(() => {});
    await fake.destroy();
  });

  it("init se résout même sans utilisateur connecté (visiteur)", async () => {
    expect(AuthService.currentUser).toBeFalsy();
    expect(userService.login).not.toHaveBeenCalled();
    expect(await firstValueFrom(service.isConnected())).toBe(false);
  });

  it("connexion : mémorise l'utilisateur et le jeton, initialise le store et recharge les listes", async () => {
    await signInWithEmailAndPassword(auth, "a@b.fr", "123456");
    await tick();
    expect(AuthService.currentUser?.email).toBe("a@b.fr");
    expect(AuthService.currentToken).toBeTruthy();
    expect(userService.login).toHaveBeenCalledTimes(1);
    const [info, token] = userService.login.mock.calls[0];
    expect(info.email).toBe("a@b.fr");
    expect(info.uid).toBe("u1");
    expect(token).toBe(AuthService.currentToken);
    expect(lists.updateAllWishlist).toHaveBeenCalled();
    expect(await firstValueFrom(service.isConnected())).toBe(true);
  });

  it("le jeton connecté part dans l'en-tête Authorization des appels API", async () => {
    await signInWithEmailAndPassword(auth, "a@b.fr", "123456");
    await tick();
    let seen: any;
    service.intercept({ headers: { set: (k: string, v: string) => ({ k, v }) }, clone: (o: any) => o } as any, {
      handle: (r: any) => ((seen = r), { subscribe() {} } as any)
    } as any);
    expect(seen.headers.k).toBe("Authorization");
    expect(seen.headers.v).toBe("Bearer " + AuthService.currentToken);
  });

  it("déconnexion : efface l'utilisateur, le jeton, réinitialise le store et recharge les listes", async () => {
    await signInWithEmailAndPassword(auth, "a@b.fr", "123456");
    await tick();
    userService.logout.mockClear();
    lists.updateAllWishlist.mockClear();
    service.logout();
    await tick();
    expect(AuthService.currentUser).toBeNull();
    expect(AuthService.currentToken).toBeNull();
    expect(userService.logout).toHaveBeenCalledTimes(1);
    expect(lists.updateAllWishlist).toHaveBeenCalled();
  });

  it("changer d'utilisateur réinitialise la session sur le nouveau compte", async () => {
    fake.backend.accounts.set("c@d.fr", { password: "abcdef", uid: "u2" });
    await signInWithEmailAndPassword(auth, "a@b.fr", "123456");
    await tick();
    await signInWithEmailAndPassword(auth, "c@d.fr", "abcdef");
    await tick();
    expect(AuthService.currentUser?.email).toBe("c@d.fr");
    expect(userService.login).toHaveBeenCalledTimes(2);
  });

  it("inscription puis refreshUser : jeton renouvelé et store resynchronisé", async () => {
    const cred = await createUserWithEmailAndPassword(auth, "n@x.fr", "secret1");
    await tick();
    userService.login.mockClear();
    await service.refreshUser(cred.user);
    expect(userService.login).toHaveBeenCalledTimes(1);
    expect(userService.login.mock.calls[0][0].email).toBe("n@x.fr");
    expect(AuthService.currentToken).toBeTruthy();
  });
});
