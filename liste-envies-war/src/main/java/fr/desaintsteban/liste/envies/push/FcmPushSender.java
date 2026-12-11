package fr.desaintsteban.liste.envies.push;

import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingException;
import com.google.firebase.messaging.MessagingErrorCode;
import com.google.firebase.messaging.Message;
import com.google.firebase.messaging.WebpushConfig;
import com.google.firebase.messaging.WebpushFcmOptions;
import com.google.firebase.messaging.WebpushNotification;

/** Envoi via Firebase Cloud Messaging (l'app Firebase est déjà initialisée par AuthFilter, sans nouveau secret). */
public final class FcmPushSender implements PushSender {
    @Override
    public boolean estDisponible() {
        return FirebaseApp.getApps().stream().anyMatch(app -> FirebaseApp.DEFAULT_APP_NAME.equals(app.getName()));
    }

    @Override
    public boolean send(String token, String title, String body, String link) throws Exception {
        if (!estDisponible()) {
            throw new IllegalStateException("Firebase non initialisé");
        }
        WebpushConfig.Builder web = WebpushConfig.builder()
                .setNotification(new WebpushNotification(title, body, "/assets/pwa/icon-192.png"));
        if (link != null) {
            web.setFcmOptions(WebpushFcmOptions.withLink(link));
        }
        try {
            FirebaseMessaging.getInstance().send(Message.builder().setToken(token).setWebpushConfig(web.build()).build());
            return true;
        } catch (FirebaseMessagingException e) {
            MessagingErrorCode code = e.getMessagingErrorCode();
            if (code == MessagingErrorCode.UNREGISTERED) {
                return false;
            }
            // Ne pas journaliser la réponse brute de FCM ni supprimer un jeton pour une erreur de requête.
            throw new IllegalStateException("FCM a refusé le push : "
                    + (code == null ? e.getErrorCode() : code));
        }
    }
}
