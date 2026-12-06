package fr.desaintsteban.liste.envies.enums;

public enum CommentType {
    PRIVATE, // See only by users in the wish list, and hidden by owners
    OWNER, // See by all users in the wish list included by owners
    OWNERS, // See only by the owners of the wish list (and the author of the comment)
    PUBLIC // See by everone
}
