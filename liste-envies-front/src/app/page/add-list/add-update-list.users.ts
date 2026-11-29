import { UserShare } from "../../models/WishList";

/**
 * Logique de preservation des partages de la page d'edition de liste,
 * isolee ici en fonctions pures pour etre testable sans Angular.
 *
 * Contexte : le resume de liste renvoye par l'index (GET /api/list) ne
 * porte jamais les membres (users=null) ; seul le detail les porte.
 * Le backend remplace l'entite entiere a la sauvegarde : envoyer un
 * users vide effacerait les partages, un users null ferait echouer
 * l'appel. Il faut donc distinguer "membres jamais charges" de
 * "suppression explicite", et reconcilier les editions explicites avec
 * les emissions serveur.
 */

/** Une emission serveur ne doit etre appliquee que si elle porte les membres. */
export function shouldApplyServerUsers(
  users: UserShare[] | null | undefined
): boolean {
  return users != null;
}

/**
 * Reapplique les ajouts/retraits explicites faits sur le formulaire (par
 * rapport a lastServerUsers, le dernier etat serveur connu) sur une
 * nouvelle emission serveur : aucun ajout perdu, aucun retrait ressuscite,
 * pas de doublon si le serveur connait deja l'ajout.
 */
export function reconcileShareUsers(
  serverUsers: UserShare[],
  lastServerUsers: UserShare[],
  formUsers: UserShare[],
  usersDirty: boolean
): UserShare[] {
  if (!usersDirty) {
    return serverUsers;
  }
  const form = formUsers || [];
  const formEmails = new Set(form.map(u => u && u.email));
  const lastEmails = new Set((lastServerUsers || []).map(u => u && u.email));
  const removedEmails = new Set(
    (lastServerUsers || [])
      .filter(u => u && !formEmails.has(u.email))
      .map(u => u.email)
  );
  const added = form.filter(u => u && !lastEmails.has(u.email));
  const serverEmails = new Set((serverUsers || []).map(u => u && u.email));
  return [
    ...(serverUsers || []).filter(u => u && !removedEmails.has(u.email)),
    ...added.filter(u => !serverEmails.has(u.email))
  ];
}

export interface ApplyServerUsersResult {
  users: UserShare[];
  lastServerUsers: UserShare[];
  usersDirty: boolean;
}

/** Calcule le nouvel etat apres application d'une emission serveur complete. */
export function applyServerShareUsers(
  serverUsers: UserShare[],
  lastServerUsers: UserShare[],
  formUsers: UserShare[],
  usersDirty: boolean
): ApplyServerUsersResult {
  const users = reconcileShareUsers(
    serverUsers || [],
    lastServerUsers || [],
    formUsers || [],
    usersDirty
  );
  const same =
    users.length === (serverUsers || []).length &&
    users.every(u =>
      (serverUsers || []).some(s => s && s.email === (u && u.email))
    );
  return { users, lastServerUsers: serverUsers || [], usersDirty: !same };
}

/** Contrat minimal d'un observable, satisfait par les Observables rxjs. */
export interface Subscribable<T> {
  subscribe(observer: { next: (value: T) => void; error: (e: unknown) => void }): void;
}

export interface SaveListFlow<TList> {
  edit: boolean;
  usersLoadedFromServer: boolean;
  setSending: (sending: boolean) => void;
  loadFullList: () => Subscribable<{ users?: UserShare[] }>;
  applyServerUsers: (users: UserShare[]) => void;
  getRawUsers: () => UserShare[];
  getOwnerFallback: () => UserShare | null;
  save: (users: UserShare[], owners: UserShare[]) => Subscribable<TList>;
  onSaved: (list: TList, users: UserShare[]) => void;
}

/**
 * Orchestration de la sauvegarde :
 * - en edition, si les membres n'ont jamais ete charges, recharge d'abord le
 *   detail complet (preserve les partages existants) puis sauvegarde ;
 * - sending est toujours reinitialise sur erreur (chargement ou sauvegarde)
 *   pour permettre un nouvel essai ;
 * - owners est recalcule depuis les users envoyes.
 */
export function saveListPreservingShares<TList extends { name?: string }>(
  flow: SaveListFlow<TList>
): void {
  flow.setSending(true);
  saveListPreservingSharesInner(flow);
}

function saveListPreservingSharesInner<TList extends { name?: string }>(
  flow: SaveListFlow<TList>
): void {
  if (flow.edit && !flow.usersLoadedFromServer) {
    flow.loadFullList().subscribe({
      next: fullList => {
        flow.applyServerUsers(fullList.users || []);
        saveListPreservingSharesInner({ ...flow, usersLoadedFromServer: true });
      },
      error: () => {
        flow.setSending(false);
      }
    });
    return;
  }
  let users = flow.getRawUsers() || [];
  if (users.length === 0) {
    users = [flow.getOwnerFallback()];
  }
  const owners = users.filter(u => u && u.type === "OWNER");
  flow.save(users, owners).subscribe({
    next: newList => {
      flow.setSending(false);
      flow.onSaved(newList, users);
    },
    error: () => {
      flow.setSending(false);
    }
  });
}
