package fr.desaintsteban.liste.envies.enums;

/**
 * Public visé par un commentaire à audience restreinte. Le serveur la résout en liste d'emails au moment de
 * l'envoi (voir Comment.recipients) : seuls l'auteur et ces destinataires voient ensuite le commentaire.
 */
public enum CommentAudience {
    MEMBERS, // les participants de la liste (hors bénéficiaires)
    OWNERS, // les bénéficiaires de la liste
    OFFERERS, // ceux qui ont indiqué qu'ils offrent cette envie
    SELECTED // des personnes choisies parmi les membres de la liste
}
