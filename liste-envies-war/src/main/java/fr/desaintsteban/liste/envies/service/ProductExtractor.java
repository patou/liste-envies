package fr.desaintsteban.liste.envies.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import fr.desaintsteban.liste.envies.dto.UrlPreviewDto;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;

import java.net.URI;
import java.util.ArrayList;
import java.util.List;

/**
 * Extrait titre, description, prix et image d'une page produit.
 * Cascade : JSON-LD Product, Open Graph, Twitter, microdata, HTML de base, puis cas particuliers Amazon.
 * Chaque niveau ne complète que les champs encore vides.
 */
public final class ProductExtractor {
    private static final ObjectMapper MAPPER = new ObjectMapper();

    private ProductExtractor() {
    }

    public static UrlPreviewDto extract(Document doc, String url) {
        UrlPreviewDto dto = new UrlPreviewDto();
        dto.setUrl(url);
        if (isAmazon(url)) {
            fromAmazon(doc, dto);
        }
        fromJsonLd(doc, dto);
        fromOpenGraph(doc, dto);
        fromTwitter(doc, dto);
        fromMicrodata(doc, dto);
        fromBasicHtml(doc, dto);
        dto.setImage(absoluteHttp(doc, dto.getImage()));
        dto.setTitle(clean(dto.getTitle()));
        dto.setDescription(clean(dto.getDescription()));
        if (dto.getSiteName() == null || dto.getSiteName().isBlank()) {
            dto.setSiteName(hostOf(url));
        }
        return dto;
    }

    public static boolean isBlocked(Document doc) {
        String title = doc.title().toLowerCase();
        return title.contains("robot check") || title.contains("captcha")
                || title.contains("access denied") || title.contains("just a moment")
                || doc.selectFirst("form[action*=validateCaptcha]") != null;
    }

    // ---- Amazon ----

    static boolean isAmazon(String url) {
        String host = hostOf(url);
        return host != null && (host.contains("amazon.") || host.equals("amzn.eu") || host.equals("amzn.to") || host.equals("a.co"));
    }

    private static void fromAmazon(Document doc, UrlPreviewDto dto) {
        Element title = doc.getElementById("productTitle");
        if (title != null) {
            set(dto, "title", title.text());
        }
        // Prix affiché : on ignore les prix barrés (.a-text-price)
        for (Element e : doc.select(".a-price:not(.a-text-price) .a-offscreen, #corePrice_feature_div .a-offscreen, #priceblock_ourprice, #priceblock_dealprice")) {
            String text = e.text();
            if (!text.isBlank()) {
                splitPrice(dto, text);
                break;
            }
        }
        Element img = doc.getElementById("landingImage");
        if (img == null) {
            img = doc.selectFirst("#imgTagWrapperId img");
        }
        if (img != null) {
            String hires = img.attr("data-old-hires");
            if (hires.isBlank()) {
                String dyn = img.attr("data-a-dynamic-image");
                if (!dyn.isBlank()) {
                    try {
                        JsonNode n = MAPPER.readTree(dyn);
                        if (n.fieldNames().hasNext()) {
                            hires = n.fieldNames().next();
                        }
                    } catch (Exception ignored) {
                        // on retombe sur src
                    }
                }
            }
            if (hires.isBlank()) {
                hires = img.attr("src");
            }
            set(dto, "image", hires);
        }
        Element desc = doc.getElementById("feature-bullets");
        if (desc != null) {
            set(dto, "description", desc.select("li span.a-list-item").eachText().stream()
                    .filter(t -> !t.isBlank()).limit(5).reduce((a, b) -> a + "\n" + b).orElse(null));
        }
        set(dto, "siteName", "Amazon");
    }

    // ---- JSON-LD ----

    private static void fromJsonLd(Document doc, UrlPreviewDto dto) {
        for (Element script : doc.select("script[type=application/ld+json]")) {
            try {
                JsonNode root = MAPPER.readTree(script.data());
                List<JsonNode> products = new ArrayList<>();
                findProducts(root, products);
                for (JsonNode p : products) {
                    set(dto, "title", text(p.get("name")));
                    set(dto, "description", text(p.get("description")));
                    set(dto, "image", imageOf(p.get("image")));
                    readOffers(p.get("offers"), dto);
                }
            } catch (Exception ignored) {
                // JSON-LD invalide : on passe au niveau suivant
            }
        }
    }

    private static void findProducts(JsonNode node, List<JsonNode> out) {
        if (node == null) {
            return;
        }
        if (node.isArray()) {
            for (JsonNode n : node) {
                findProducts(n, out);
            }
        } else if (node.isObject()) {
            if (isProduct(node.get("@type"))) {
                out.add(node);
            }
            findProducts(node.get("@graph"), out);
            findProducts(node.get("mainEntity"), out);
        }
    }

    private static boolean isProduct(JsonNode type) {
        if (type == null) {
            return false;
        }
        if (type.isArray()) {
            for (JsonNode t : type) {
                if (isProduct(t)) {
                    return true;
                }
            }
            return false;
        }
        String t = type.asText("");
        return t.equals("Product") || t.equals("ProductGroup") || t.endsWith("/Product");
    }

    private static void readOffers(JsonNode offers, UrlPreviewDto dto) {
        if (offers == null) {
            return;
        }
        if (offers.isArray()) {
            for (JsonNode o : offers) {
                readOffers(o, dto);
                if (dto.getPrice() != null) {
                    return;
                }
            }
            return;
        }
        String price = text(offers.get("price"));
        if (price == null) {
            price = text(offers.get("lowPrice"));
        }
        if (price == null && offers.has("priceSpecification")) {
            JsonNode spec = offers.get("priceSpecification");
            price = text(spec.isArray() && spec.size() > 0 ? spec.get(0).get("price") : spec.get("price"));
        }
        if (price != null) {
            set(dto, "price", normalizePrice(price));
            set(dto, "currency", text(offers.get("priceCurrency")));
        }
        readOffers(offers.get("offers"), dto);
    }

    private static String imageOf(JsonNode image) {
        if (image == null) {
            return null;
        }
        if (image.isArray()) {
            return image.size() > 0 ? imageOf(image.get(0)) : null;
        }
        if (image.isObject()) {
            return text(image.has("url") ? image.get("url") : image.get("contentUrl"));
        }
        return text(image);
    }

    private static String text(JsonNode n) {
        if (n == null || n.isNull() || n.isContainerNode()) {
            return null;
        }
        String s = n.asText();
        return s == null || s.isBlank() ? null : s.trim();
    }

    // ---- Open Graph / Twitter / microdata / HTML ----

    private static void fromOpenGraph(Document doc, UrlPreviewDto dto) {
        set(dto, "title", meta(doc, "property", "og:title"));
        set(dto, "description", meta(doc, "property", "og:description"));
        set(dto, "image", meta(doc, "property", "og:image"));
        set(dto, "image", meta(doc, "property", "og:image:secure_url"));
        set(dto, "siteName", meta(doc, "property", "og:site_name"));
        String price = firstNonNull(meta(doc, "property", "product:price:amount"),
                meta(doc, "property", "og:price:amount"));
        if (price != null) {
            set(dto, "price", normalizePrice(price));
        }
        set(dto, "currency", firstNonNull(meta(doc, "property", "product:price:currency"),
                meta(doc, "property", "og:price:currency")));
    }

    private static void fromTwitter(Document doc, UrlPreviewDto dto) {
        set(dto, "title", firstNonNull(meta(doc, "name", "twitter:title"), meta(doc, "property", "twitter:title")));
        set(dto, "description", firstNonNull(meta(doc, "name", "twitter:description"), meta(doc, "property", "twitter:description")));
        set(dto, "image", firstNonNull(meta(doc, "name", "twitter:image"), meta(doc, "property", "twitter:image")));
        String price = meta(doc, "name", "twitter:data1");
        if (price != null && price.matches(".*\\d.*") && dto.getPrice() == null) {
            splitPrice(dto, price);
        }
    }

    private static void fromMicrodata(Document doc, UrlPreviewDto dto) {
        Element product = doc.selectFirst("[itemtype~=schema.org/Product]");
        Element scope = product != null ? product : doc;
        Element name = scope.selectFirst("[itemprop=name]");
        if (name != null) {
            set(dto, "title", name.hasAttr("content") ? name.attr("content") : name.text());
        }
        Element img = scope.selectFirst("[itemprop=image]");
        if (img != null) {
            set(dto, "image", firstNonNull(blankToNull(img.attr("content")), blankToNull(img.attr("src")), blankToNull(img.attr("href"))));
        }
        Element price = scope.selectFirst("[itemprop=price]");
        if (price != null) {
            String v = price.hasAttr("content") ? price.attr("content") : price.text();
            set(dto, "price", normalizePrice(v));
        }
        Element cur = scope.selectFirst("[itemprop=priceCurrency]");
        if (cur != null) {
            set(dto, "currency", cur.hasAttr("content") ? cur.attr("content") : cur.text());
        }
        Element desc = scope.selectFirst("[itemprop=description]");
        if (desc != null) {
            set(dto, "description", desc.hasAttr("content") ? desc.attr("content") : desc.text());
        }
    }

    private static void fromBasicHtml(Document doc, UrlPreviewDto dto) {
        set(dto, "title", doc.title());
        if (dto.getTitle() == null) {
            Element h1 = doc.selectFirst("h1");
            if (h1 != null) {
                set(dto, "title", h1.text());
            }
        }
        set(dto, "description", meta(doc, "name", "description"));
        Element link = doc.selectFirst("link[rel=image_src]");
        if (link != null) {
            set(dto, "image", link.attr("href"));
        }
    }

    // ---- utilitaires ----

    private static String meta(Document doc, String attr, String name) {
        Element e = doc.selectFirst("meta[" + attr + "=\"" + name + "\"]");
        return e == null ? null : blankToNull(e.attr("content"));
    }

    private static void set(UrlPreviewDto dto, String field, String value) {
        if (value == null || value.isBlank()) {
            return;
        }
        value = value.trim();
        switch (field) {
            case "title": if (dto.getTitle() == null) dto.setTitle(value); break;
            case "description": if (dto.getDescription() == null) dto.setDescription(value); break;
            case "price": if (dto.getPrice() == null) dto.setPrice(value); break;
            case "currency": if (dto.getCurrency() == null) dto.setCurrency(value); break;
            case "image": if (dto.getImage() == null) dto.setImage(value); break;
            case "siteName": if (dto.getSiteName() == null) dto.setSiteName(value); break;
            default: break;
        }
    }

    /** "229,77 €" -> prix 229.77, devise EUR. */
    private static void splitPrice(UrlPreviewDto dto, String raw) {
        String cur = null;
        if (raw.contains("€")) cur = "EUR";
        else if (raw.contains("$")) cur = "USD";
        else if (raw.contains("£")) cur = "GBP";
        set(dto, "price", normalizePrice(raw));
        set(dto, "currency", cur);
    }

    /** Garde les chiffres et un séparateur décimal point : "1 229,77 €" -> "1229.77". */
    static String normalizePrice(String raw) {
        if (raw == null) {
            return null;
        }
        String s = raw.replaceAll("[^0-9.,]", "");
        if (s.isEmpty()) {
            return null;
        }
        int lastComma = s.lastIndexOf(',');
        int lastDot = s.lastIndexOf('.');
        int sep = Math.max(lastComma, lastDot);
        if (sep >= 0 && s.length() - sep - 1 <= 2 && s.length() - sep - 1 > 0) {
            String intPart = s.substring(0, sep).replaceAll("[.,]", "");
            return intPart + "." + s.substring(sep + 1);
        }
        return s.replaceAll("[.,]", "");
    }

    private static String absoluteHttp(Document doc, String image) {
        if (image == null || image.isBlank()) {
            return null;
        }
        try {
            String base = doc.baseUri();
            URI u = base == null || base.isBlank() ? new URI(image.trim()) : new URI(base).resolve(image.trim());
            String scheme = u.getScheme();
            return "http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme) ? u.toString() : null;
        } catch (Exception e) {
            return null;
        }
    }

    private static String hostOf(String url) {
        try {
            String h = new URI(url).getHost();
            return h == null ? null : h.toLowerCase().replaceFirst("^www\\.", "");
        } catch (Exception e) {
            return null;
        }
    }

    private static String clean(String s) {
        return s == null ? null : s.replaceAll("\\s+", " ").trim();
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s;
    }

    private static String firstNonNull(String... values) {
        for (String v : values) {
            if (v != null) {
                return v;
            }
        }
        return null;
    }
}
