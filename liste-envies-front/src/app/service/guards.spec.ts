import { TestBed } from "@angular/core/testing";
import { Router, UrlTree } from "@angular/router";
import { firstValueFrom, of } from "rxjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthService } from "./auth.service";
import { IsConnectedGuard } from "./is-connected.guard";
import { IsNotConnectedGuard } from "./is-not-connected.guard";
import { IsOwnerGuard } from "./is-owner.guard";
import { WishesListQuery } from "../state/wishes/wishes-list.query";

const route: any = { params: {} };
const state: any = {};
const urlTree = (url: string) => ({ url }) as unknown as UrlTree;

function setup(extra: any[] = [], connected = false) {
  const router = { parseUrl: vi.fn((u: string) => urlTree(u)) };
  TestBed.configureTestingModule({
    providers: [
      { provide: Router, useValue: router },
      { provide: AuthService, useValue: { isConnected: () => of(connected) } },
      ...extra
    ]
  });
  return router;
}

describe("IsConnectedGuard", () => {
  it("laisse passer un utilisateur connecté", async () => {
    setup([], true);
    const result = await firstValueFrom(
      TestBed.inject(IsConnectedGuard).canActivate(route, state)
    );
    expect(result).toBe(true);
  });

  it("redirige vers /connect sinon", async () => {
    const router = setup([], false);
    const result = await firstValueFrom(
      TestBed.inject(IsConnectedGuard).canActivate(route, state)
    );
    expect(router.parseUrl).toHaveBeenCalledWith("/connect");
    expect(result).toEqual(urlTree("/connect"));
  });
});

describe("IsNotConnectedGuard", () => {
  it("laisse passer un visiteur", async () => {
    setup([], false);
    const result = await firstValueFrom(
      TestBed.inject(IsNotConnectedGuard).canActivate(route, state)
    );
    expect(result).toBe(true);
  });

  it("redirige un utilisateur connecté vers /", async () => {
    setup([], true);
    const result = await firstValueFrom(
      TestBed.inject(IsNotConnectedGuard).canActivate(route, state)
    );
    expect(result).toEqual(urlTree("/"));
  });
});

describe("IsOwnerGuard", () => {
  function entities(map: Record<string, any>) {
    return {
      provide: WishesListQuery,
      useValue: { selectEntity: (id: string) => of(map[id]) }
    };
  }

  beforeEach(() => TestBed.resetTestingModule());

  it("redirige vers / sans identifiant de liste", () => {
    setup([entities({})]);
    const result = TestBed.inject(IsOwnerGuard).canActivate(
      { params: {} } as any,
      state
    );
    expect(result).toEqual(urlTree("/"));
  });

  it("autorise le propriétaire", async () => {
    setup([entities({ noel: { name: "noel", owner: true } })]);
    const result = await firstValueFrom(
      TestBed.inject(IsOwnerGuard).canActivate(
        { params: { listId: "noel" } } as any,
        state
      ) as any
    );
    expect(result).toBe(true);
  });

  it("renvoie un non propriétaire vers la page de la liste", async () => {
    setup([entities({ noel: { name: "noel", owner: false } })]);
    const result = await firstValueFrom(
      TestBed.inject(IsOwnerGuard).canActivate(
        { params: { listId: "noel" } } as any,
        state
      ) as any
    );
    expect(result).toEqual(urlTree("/noel"));
  });
});
