package fr.desaintsteban.liste.envies.service;

import com.fasterxml.jackson.databind.JsonNode;
import fr.desaintsteban.liste.envies.dto.UrlPreviewDto;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;

import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Repli pour les sites WordPress / WooCommerce dont la page ne donne que le titre (pas de balises Open Graph).
 * La page annonce elle-même ses points d'accès : oEmbed, API REST (/wp-json/wp/v2/...). Pour un produit WooCommerce,
 * l'API publique "Store" donne prix et images. Seuls des liens du même site que la page sont suivis.
 */
public final class WordPressPreview {
    private static final Pattern REST_ID = Pattern.compile("/wp-json/wp/v2/product/(\\d+)");

    private WordPressPreview() {
    }

    /** Points d'accès annoncés par la page, dans l'ordre d'essai (le plus riche d'abord). */
    public static List<URI> candidates(Document doc, String pageUrl) {
        List<URI> out = new ArrayList<>();
        URI page;
        try {
            page = new URI(pageUrl);
        } catch (Exception e) {
            return out;
        }
        Element rest = doc.selectFirst("link[rel=alternate][type=application/json][href*=/wp-json/wp/v2/]");
        if (rest != null) {
            String href = rest.absUrl("href");
            Matcher m = REST_ID.matcher(href);
            if (m.find()) {
                add(out, page, page.resolve("/wp-json/wc/store/v1/products/" + m.group(1)));
            }
            add(out, page, href);
        }
        Element oembed = doc.selectFirst("link[rel=alternate][type=application/json+oembed]");
        if (oembed != null) {
            add(out, page, oembed.absUrl("href"));
        }
        return out;
    }

    private static void add(List<URI> out, URI page, String href) {
        try {
            add(out, page, new URI(href));
        } catch (Exception ignored) {
            // lien d'API illisible : ignoré
        }
    }

    private static void add(List<URI> out, URI page, URI candidate) {
        if (candidate.getHost() != null && page.getHost() != null
                && candidate.getHost().equalsIgnoreCase(page.getHost())
                && candidate.getScheme() != null && candidate.getScheme().equalsIgnoreCase(page.getScheme())) {
            out.add(candidate);
        }
    }

    /** Complète les champs encore vides à partir d'une réponse JSON d'un des trois points d'accès. */
    public static void apply(JsonNode json, UrlPreviewDto dto) {
        if (json == null || !json.isObject()) {
            return;
        }
        if (json.has("prices")) { // WooCommerce Store API
            ProductExtractor.set(dto, "title", str(json.get("name")));
            ProductExtractor.set(dto, "description", html(str(json.get("short_description"))));
            ProductExtractor.set(dto, "description", html(str(json.get("description"))));
            JsonNode prices = json.get("prices");
            String amount = str(prices.get("price"));
            if (amount != null && amount.matches("\\d+")) {
                int minor = prices.has("currency_minor_unit") ? prices.get("currency_minor_unit").asInt(2) : 2;
                java.math.BigDecimal value = new java.math.BigDecimal(amount).movePointLeft(minor);
                if (value.signum() > 0) {
                    ProductExtractor.set(dto, "price", value.toPlainString());
                    ProductExtractor.set(dto, "currency", str(prices.get("currency_code")));
                }
            }
            JsonNode images = json.get("images");
            if (images != null && images.isArray() && images.size() > 0) {
                ProductExtractor.set(dto, "image", str(images.get(0).get("src")));
            }
        } else if (json.has("provider_name")) { // oEmbed
            ProductExtractor.set(dto, "title", str(json.get("title")));
            ProductExtractor.set(dto, "image", str(json.get("thumbnail_url")));
            ProductExtractor.set(dto, "siteName", str(json.get("provider_name")));
        } else if (json.has("slug")) { // WordPress REST
            JsonNode title = json.get("title");
            ProductExtractor.set(dto, "title", title == null ? null : html(str(title.get("rendered"))));
            JsonNode excerpt = json.get("excerpt");
            ProductExtractor.set(dto, "description", excerpt == null ? null : html(str(excerpt.get("rendered"))));
        }
    }

    /** Vrai si la page a besoin d'être complétée. */
    public static boolean incomplete(UrlPreviewDto dto) {
        return dto.getImage() == null || dto.getPrice() == null || dto.getDescription() == null;
    }

    private static String html(String s) {
        return s == null ? null : Jsoup.parse(s).text();
    }

    private static String str(JsonNode n) {
        if (n == null || n.isNull() || n.isContainerNode()) {
            return null;
        }
        String s = n.asText();
        return s == null || s.isBlank() ? null : s;
    }
}
