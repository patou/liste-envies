import { expect, test } from "vitest";
import { Subject } from "rxjs";
import { UserShare } from "../../models/WishList";
import {
  applyServerShareUsers,
  reconcileShareUsers,
  saveListPreservingShares,
  shouldApplyServerUsers
} from "./add-update-list.users";

/**
 * Tests unitaires deterministes de la preservation des partages.
 *
 * Execute par Vitest : `yarn test`.
 */

const A: UserShare = { email: "a@test", type: "OWNER" };
const B: UserShare = { email: "b@test", type: "SHARED" };
const X: UserShare = { email: "x@test", type: "SHARED" };

test("resume users=null apres detail : jamais applique au formulaire", () => {
  expect(shouldApplyServerUsers(null)).toBe(false);
  expect(shouldApplyServerUsers(undefined)).toBe(false);
  expect(shouldApplyServerUsers([A, B])).toBe(true);
});

test("emission serveur sans edition explicite : remplacement simple", () => {
  const result = applyServerShareUsers([A, B], [], [], false);
  expect(result.users).toStrictEqual([A, B]);
  expect(result.usersDirty).toBe(false);
});

test("ajout explicite avant arrivee du detail : ajout preserve, partages intacts", () => {
  // L'utilisateur ajoute X alors que le formulaire n'a encore recu aucun
  // membre (resume seul vu), puis le detail [A, B] arrive.
  const result = applyServerShareUsers([A, B], [], [X], true);
  expect(result.users).toStrictEqual([A, B, X]);
  expect(result.usersDirty).toBe(true);
});

test("retrait explicite puis emission serveur : le retrait est honore", () => {
  // [A, B] charges, l'utilisateur retire B, puis le serveur reemet [A, B].
  const result = applyServerShareUsers([A, B], [A, B], [A], true);
  expect(result.users).toStrictEqual([A]);
  expect(result.usersDirty).toBe(true);
});

test("ajout et retrait combines sur deux emissions successives", () => {
  let state = applyServerShareUsers([A, B], [], [], false);
  // utilisateur : retire A, ajoute X
  state = applyServerShareUsers([A, B], state.lastServerUsers, [B, X], true);
  expect(state.users).toStrictEqual([B, X]);
  // nouvelle emission serveur identique : toujours [B, X]
  state = applyServerShareUsers([A, B], state.lastServerUsers, [B, X], true);
  expect(state.users).toStrictEqual([B, X]);
});

test("pas de doublon quand le serveur connait deja l'ajout", () => {
  const result = reconcileShareUsers([A, B, X], [A, B], [A, B, X], true);
  expect(result).toStrictEqual([A, B, X]);
});

test("sauvegarde : membres non charges -> detail recharge d'abord (reponse differree), puis envoi des membres du serveur", () => {
  const events: string[] = [];
  const load = new Subject<{ users?: UserShare[] }>();
  const save = new Subject<{ name?: string }>();
  let sending: boolean | null = null;
  let applied: UserShare[] | null = null;
  let savedUsers: UserShare[] | null = null;
  let formUsers: UserShare[] = [];

  saveListPreservingShares<{ name?: string }>({
    edit: true,
    usersLoadedFromServer: false,
    setSending: s => {
      sending = s;
      events.push("sending=" + s);
    },
    loadFullList: () => {
      events.push("load");
      return load;
    },
    applyServerUsers: users => {
      applied = users;
      formUsers = users;
      events.push("apply");
    },
    getRawUsers: () => formUsers,
    getOwnerFallback: () => A,
    save: users => {
      savedUsers = users;
      events.push("save");
      return save;
    },
    onSaved: () => events.push("saved")
  });

  // Rien n'est sauvegarde tant que le detail n'est pas arrive.
  expect(events).toStrictEqual(["sending=true", "load"]);
  load.next({ users: [A, B] });
  load.complete();
  expect(applied).toStrictEqual([A, B]);
  // La sauvegarde envoie les membres du serveur (jamais [] ni null).
  expect(savedUsers).toStrictEqual([A, B]);
  save.next({ name: "liste" });
  save.complete();
  expect(events).toStrictEqual([
    "sending=true",
    "load",
    "apply",
    "save",
    "sending=false",
    "saved"
  ]);
});

test("sauvegarde : erreur de chargement du detail -> sending reinitialise, aucun envoi", () => {
  const events: string[] = [];
  const load = new Subject<{ users?: UserShare[] }>();
  let sending: boolean | null = null;

  saveListPreservingShares({
    edit: true,
    usersLoadedFromServer: false,
    setSending: s => {
      sending = s;
    },
    loadFullList: () => load,
    applyServerUsers: () => events.push("apply"),
    getRawUsers: () => [],
    getOwnerFallback: () => A,
    save: () => {
      events.push("save");
      return new Subject();
    },
    onSaved: () => events.push("saved")
  });

  load.error(new Error("reseau"));
  expect(sending).toBe(false);
  expect(events).toStrictEqual([]);
});

test("sauvegarde : erreur du POST -> sending reinitialise pour retry", () => {
  const save = new Subject<{ name?: string }>();
  const sendings: boolean[] = [];

  saveListPreservingShares({
    edit: true,
    usersLoadedFromServer: true,
    setSending: s => sendings.push(s),
    loadFullList: () => new Subject(),
    applyServerUsers: () => undefined,
    getRawUsers: () => [A, B],
    getOwnerFallback: () => A,
    save: () => save,
    onSaved: () => undefined
  });

  save.error(new Error("500"));
  expect(sendings).toStrictEqual([true, false]);
});

test("sauvegarde : owners recalcule depuis les users envoyes", () => {
  const save = new Subject<{ name?: string }>();
  let sentOwners: UserShare[] | null = null;

  saveListPreservingShares({
    edit: false,
    usersLoadedFromServer: false,
    setSending: () => undefined,
    loadFullList: () => new Subject(),
    applyServerUsers: () => undefined,
    getRawUsers: () => [A, B],
    getOwnerFallback: () => A,
    save: (_users, owners) => {
      sentOwners = owners;
      return save;
    },
    onSaved: () => undefined
  });

  expect(sentOwners).toStrictEqual([A]);
});

test("sauvegarde : creation sans membres -> owner courant injecte", () => {
  const save = new Subject<{ name?: string }>();
  let savedUsers: UserShare[] | null = null;

  saveListPreservingShares({
    edit: false,
    usersLoadedFromServer: false,
    setSending: () => undefined,
    loadFullList: () => new Subject(),
    applyServerUsers: () => undefined,
    getRawUsers: () => [],
    getOwnerFallback: () => A,
    save: users => {
      savedUsers = users;
      return save;
    },
    onSaved: () => undefined
  });

  expect(savedUsers).toStrictEqual([A]);
});
