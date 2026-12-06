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
  type?: "PARTICIPANTS" | "PUBLIC" | "ALL" | "OWNERS" | "OFFERS";
  /** Identifiant, pour pouvoir répondre (absent des anciens commentaires). */
  id?: string;
  /** Commentaire auquel celui-ci répond : la réponse copie sa visibilité. */
  replyTo?: string;
}

export enum WishItemState {
  DRAFT = "DRAFT",
  ACTIVE = "ACTIVE",
  ARCHIVED = "ARCHIVED",
  DELETED = "DELETED"
}
