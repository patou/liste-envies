package fr.desaintsteban.liste.envies.push;

/** Envoi d'une notification web push à un appareil (jeton FCM). */
public interface PushSender {
    /** Vérification locale, sans appel à Firebase ni à la base. */
    default boolean estDisponible() {
        return true;
    }

    /**
     * @return false si le jeton n'est plus valide (appareil désinscrit) et doit être oublié.
     */
    boolean send(String token, String title, String body, String link) throws Exception;
}
