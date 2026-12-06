export interface WishItem {
  id?: number;
  state?: WishItemState;
  listId?: string;
  listTitle?: string;
  owner?: Person;
  suggest?: boolean;
  deleted?: boolean;
  archived?: boolean;
  label?: string;
  description?: string | null;
  price?: string | null;
  pictures?: string[];
  /** Emoji choisi par le propriétaire pour une envie sans photo (sinon choix automatique). */
  emoji?: string | null;
  date?: number;
  urls?: UrlsEntity[] | null;
  userTake?: Person[];
  given?: boolean;
  userGiven?: boolean;
  allreadyGiven?: boolean;
  canEdit?: boolean;
  canParticipate?: boolean;
  canComment?: boolean;
  canSuggest?: boolean;
  comments?: WishComment[] | null;
  rating?: number;
  draft?: boolean;
}
export interface Person {
  email?: string;
  name: string;
  picture?: string;
}
export interface UrlsEntity {
  url: string;
  name: string;
}

export interface WishComment {
  date?: string;
  from?: Person;
  text: string;
  type?: "PRIVATE" | "PUBLIC" | "OWNER";
  /** Audience restreinte (absente pour un commentaire classique). */
  id?: string;
  audience?: CommentAudience;
  /** En envoi : personnes choisies (SELECTED). En lecture : renseigné pour l'auteur seulement. */
  recipients?: string[];
  replyTo?: string;
  /** Nombre de personnes qui voient le commentaire (auteur compris), pour un commentaire restreint. */
  viewerCount?: number;
}

export type CommentAudience = "MEMBERS" | "OWNERS" | "OFFERERS" | "SELECTED";

export enum WishItemState {
  DRAFT = "DRAFT",
  ACTIVE = "ACTIVE",
  ARCHIVED = "ARCHIVED",
  DELETED = "DELETED"
}
