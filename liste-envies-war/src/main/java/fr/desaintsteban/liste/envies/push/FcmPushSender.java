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
    public boolean send(String token, String title, String body, String link) throws Exception {
        if (FirebaseApp.getApps().isEmpty()) {
            return true; // pas configuré : on ne perd pas le jeton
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
            return !(code == MessagingErrorCode.UNREGISTERED || code == MessagingErrorCode.INVALID_ARGUMENT);
        }
    }
}
