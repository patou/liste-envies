package fr.desaintsteban.liste.envies.enums;

public enum CommentType {
    PARTICIPANTS, // Vu seulement par les membres de la liste (participants), caché aux bénéficiaires
    ALL, // Vu par les membres et par les bénéficiaires de la liste
    OWNERS, // Vu seulement par les bénéficiaires de la liste (et l'auteur du commentaire)
    OFFERS, // Vu seulement par ceux qui offrent cette envie (et l'auteur), jamais par les bénéficiaires
    PUBLIC, // Vu par tout le monde

    /** Ancien nom de PARTICIPANTS, encore lu dans les commentaires déjà enregistrés. */
    @Deprecated
    PRIVATE,
    /** Ancien nom de ALL, encore lu dans les commentaires déjà enregistrés. */
    @Deprecated
    OWNER;

    /** Valeur actuelle : les anciens noms (PRIVATE, OWNER) donnent PARTICIPANTS et ALL. */
    @SuppressWarnings("deprecation")
    public CommentType canonical() {
        switch (this) {
            case PRIVATE:
                return PARTICIPANTS;
            case OWNER:
                return ALL;
            default:
                return this;
        }
    }

    public static CommentType canonical(CommentType type) {
        return type == null ? null : type.canonical();
    }
}
