package fr.desaintsteban.liste.envies.digest;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;

/** Jeton signé (HMAC-SHA256) pour le lien de désabonnement : il ne se devine pas et ne donne accès à rien d'autre. */
public final class DigestToken {
    private DigestToken() { }

    public static String sign(String email, String secret) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] sig = mac.doFinal(("desabonnement:" + email.toLowerCase()).getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(sig);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    public static boolean verify(String email, String token, String secret) {
        if (email == null || token == null || secret == null || secret.isBlank()) {
            return false;
        }
        return MessageDigest.isEqual(
                sign(email, secret).getBytes(StandardCharsets.UTF_8),
                token.getBytes(StandardCharsets.UTF_8));
    }
}
