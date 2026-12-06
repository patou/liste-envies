package fr.desaintsteban.liste.envies.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import fr.desaintsteban.liste.envies.dto.UrlPreviewDto;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class WordPressPreviewTest {
    private static final String PAGE = "https://orgues-nouvelles.org/produit/calendrier-orgues-nouvelles-2027/";
    private static final String HTML = "<html><head><title>Calendrier 2027</title>"
            + "<link rel=\"alternate\" title=\"oEmbed (JSON)\" type=\"application/json+oembed\" href=\"https://orgues-nouvelles.org/wp-json/oembed/1.0/embed?url=x&#038;lang=fr\" />"
            + "<link rel=\"alternate\" title=\"JSON\" type=\"application/json\" href=\"https://orgues-nouvelles.org/wp-json/wp/v2/product/176661\" />"
            + "<link rel=\"alternate\" type=\"application/json\" href=\"https://evil.example/wp-json/wp/v2/product/1\" />"
            + "</head><body></body></html>";

    @Test
    void decouvreLesPointsDAccesDuMemeSite() {
        Document doc = Jsoup.parse(HTML, PAGE);
        List<java.net.URI> c = WordPressPreview.candidates(doc, PAGE);
        assertEquals(3, c.size());
        assertEquals("https://orgues-nouvelles.org/wp-json/wc/store/v1/products/176661", c.get(0).toString());
        assertEquals("https://orgues-nouvelles.org/wp-json/wp/v2/product/176661", c.get(1).toString());
        assertTrue(c.get(2).toString().contains("oembed"));
        assertTrue(c.stream().allMatch(u -> u.getHost().equals("orgues-nouvelles.org")));
    }

    @Test
    void completeAvecStoreApiPuisOEmbed() throws Exception {
        ObjectMapper m = new ObjectMapper();
        UrlPreviewDto dto = new UrlPreviewDto();
        dto.setTitle("Calendrier 2027");
        WordPressPreview.apply(m.readTree("{\"provider_name\":\"Orgues Nouvelles\",\"title\":\"Autre titre\",\"thumbnail_url\":\"https://i0.wp.com/a.jpg\"}"), dto);
        assertEquals("Calendrier 2027", dto.getTitle());
        assertEquals("https://i0.wp.com/a.jpg", dto.getImage());
        assertEquals("Orgues Nouvelles", dto.getSiteName());

        WordPressPreview.apply(m.readTree("{\"name\":\"N\",\"short_description\":\"<p>Beau <b>calendrier</b></p>\","
                + "\"prices\":{\"price\":\"2500\",\"currency_code\":\"EUR\",\"currency_minor_unit\":2},"
                + "\"images\":[{\"src\":\"https://i0.wp.com/b.jpg\"}]}"), dto);
        assertEquals("25.00", dto.getPrice());
        assertEquals("EUR", dto.getCurrency());
        assertEquals("Beau calendrier", dto.getDescription());
        assertEquals("https://i0.wp.com/a.jpg", dto.getImage());
    }

    @Test
    void restWordPressDonneTitreEtExtrait() throws Exception {
        UrlPreviewDto dto = new UrlPreviewDto();
        WordPressPreview.apply(new ObjectMapper().readTree("{\"slug\":\"s\",\"title\":{\"rendered\":\"A &amp; B\"},\"excerpt\":{\"rendered\":\"<p>Texte</p>\"}}"), dto);
        assertEquals("A & B", dto.getTitle());
        assertEquals("Texte", dto.getDescription());
    }
}
