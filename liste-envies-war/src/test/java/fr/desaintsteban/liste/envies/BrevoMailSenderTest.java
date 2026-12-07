package fr.desaintsteban.liste.envies;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Envoi via l'API Brevo : configuration par environnement, corps JSON, clé en en-tête, erreurs remontées. Serveur local, aucun envoi réel. */
public class BrevoMailSenderTest {
    private static final String BREVO = "fr.desaintsteban.liste.envies.digest.MailSenders$BrevoMailSender";

    private Object sender(String url) throws Exception {
        Class<?> c = Class.forName(BREVO);
        var ctor = c.getDeclaredConstructor(String.class, String.class, String.class, String.class);
        ctor.setAccessible(true);
        return ctor.newInstance(url, "cle-de-test", "recap@exemple.fr", "Liste de mes envies");
    }

    @Test
    public void choixSelonLaConfiguration() {
        var M = fr.desaintsteban.liste.envies.digest.MailSenders.class;
        java.util.function.Function<Map<String, String>, fr.desaintsteban.liste.envies.digest.MailSender> f =
                m -> fr.desaintsteban.liste.envies.digest.MailSenders.fromEnv(m::get);
        assertThat(f.apply(Map.of())).isNull();
        assertThat(f.apply(Map.of("BREVO_API_KEY", "k"))).isNull(); // clé sans expéditeur
        assertThat(f.apply(Map.of("DIGEST_MAIL_FROM", "a@b.fr")).getClass().getSimpleName()).isEqualTo("AppEngineMailSender");
        assertThat(f.apply(Map.of("BREVO_API_KEY", "k", "BREVO_MAIL_FROM", "a@b.fr")).getClass().getSimpleName()).isEqualTo("BrevoMailSender");
        assertThat(f.apply(Map.of("DIGEST_MAIL_FROM", "a@b.fr", "BREVO_API_KEY", "k")).getClass().getSimpleName()).isEqualTo("FallbackMailSender");
        assertThat(f.apply(Map.of("DIGEST_MAIL_FROM", "a@b.fr", "BREVO_API_KEY", " ")).getClass().getSimpleName()).isEqualTo("AppEngineMailSender");
    }

    @Test
    public void repliSurBrevoSiAppEngineEchoue() throws Exception {
        Class<?> fb = Class.forName("fr.desaintsteban.liste.envies.digest.MailSenders$FallbackMailSender");
        var ctor = fb.getDeclaredConstructor(fr.desaintsteban.liste.envies.digest.MailSender.class, fr.desaintsteban.liste.envies.digest.MailSender.class);
        ctor.setAccessible(true);
        java.util.List<String> envois = new java.util.ArrayList<>();
        fr.desaintsteban.liste.envies.digest.MailSender ko = (t, s, x, h, hd) -> { throw new NoClassDefFoundError("API Mail absente"); };
        fr.desaintsteban.liste.envies.digest.MailSender ok = (t, s, x, h, hd) -> envois.add("brevo:" + t);
        ((fr.desaintsteban.liste.envies.digest.MailSender) ctor.newInstance(ko, ok)).send("a@b.fr", "s", "t", "h", Map.of());
        assertThat(envois).containsExactly("brevo:a@b.fr");
        envois.clear();
        fr.desaintsteban.liste.envies.digest.MailSender principal = (t, s, x, h, hd) -> envois.add("appengine:" + t);
        ((fr.desaintsteban.liste.envies.digest.MailSender) ctor.newInstance(principal, ok)).send("a@b.fr", "s", "t", "h", Map.of());
        assertThat(envois).containsExactly("appengine:a@b.fr");
    }

    @Test
    public void envoieLeBonCorpsAvecLaCleEnEnTete() throws Exception {
        AtomicReference<String> corps = new AtomicReference<>();
        AtomicReference<String> cle = new AtomicReference<>();
        AtomicReference<String> methode = new AtomicReference<>();
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v3/smtp/email", ex -> {
            methode.set(ex.getRequestMethod());
            cle.set(ex.getRequestHeaders().getFirst("api-key"));
            corps.set(new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] ok = "{\"messageId\":\"x\"}".getBytes(StandardCharsets.UTF_8);
            ex.sendResponseHeaders(201, ok.length);
            ex.getResponseBody().write(ok);
            ex.close();
        });
        server.start();
        try {
            Object s = sender("http://127.0.0.1:" + server.getAddress().getPort() + "/v3/smtp/email");
            Map<String, String> headers = new LinkedHashMap<>();
            headers.put("List-Unsubscribe", "<https://liste.example.test/desabo>");
            ((fr.desaintsteban.liste.envies.digest.MailSender) s).send("camille@exemple.fr", "2 nouveautés", "texte", "<p>html</p>", headers);

            assertThat(methode.get()).isEqualTo("POST");
            assertThat(cle.get()).isEqualTo("cle-de-test");
            JsonObject j = JsonParser.parseString(corps.get()).getAsJsonObject();
            assertThat(j.getAsJsonObject("sender").get("email").getAsString()).isEqualTo("recap@exemple.fr");
            assertThat(j.getAsJsonObject("sender").get("name").getAsString()).isEqualTo("Liste de mes envies");
            assertThat(j.getAsJsonArray("to").get(0).getAsJsonObject().get("email").getAsString()).isEqualTo("camille@exemple.fr");
            assertThat(j.get("subject").getAsString()).isEqualTo("2 nouveautés");
            assertThat(j.get("textContent").getAsString()).isEqualTo("texte");
            assertThat(j.get("htmlContent").getAsString()).isEqualTo("<p>html</p>");
            assertThat(j.getAsJsonObject("headers").get("List-Unsubscribe").getAsString()).isEqualTo("<https://liste.example.test/desabo>");
            assertThat(corps.get()).doesNotContain("cle-de-test");
        } finally {
            server.stop(0);
        }
    }

    @Test
    public void unRefusDeBrevoRemonteEnErreurSansLaCle() throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v3/smtp/email", ex -> {
            byte[] r = "{\"code\":\"invalid_parameter\",\"message\":\"Sender is not valid\"}".getBytes(StandardCharsets.UTF_8);
            ex.sendResponseHeaders(400, r.length);
            ex.getResponseBody().write(r);
            ex.close();
        });
        server.start();
        try {
            var s = (fr.desaintsteban.liste.envies.digest.MailSender) sender("http://127.0.0.1:" + server.getAddress().getPort() + "/v3/smtp/email");
            assertThatThrownBy(() -> s.send("a@b.fr", "s", "t", "<p>h</p>", Map.of()))
                    .hasMessageContaining("400").hasMessageContaining("Sender is not valid").hasMessageNotContaining("cle-de-test");
        } finally {
            server.stop(0);
        }
    }
}
