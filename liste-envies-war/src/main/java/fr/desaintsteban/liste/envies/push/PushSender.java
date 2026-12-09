package fr.desaintsteban.liste.envies.push;

/** Envoi d'une notification web push à un appareil (jeton FCM). */
public interface PushSender {
    /**
     * @return false si le jeton n'est plus valide (appareil désinscrit) et doit être oublié.
     */
    boolean send(String token, String title, String body, String link) throws Exception;
}
