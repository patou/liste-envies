package fr.desaintsteban.liste.envies.service;

import fr.desaintsteban.liste.envies.dto.UrlPreviewDto;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ProductExtractorTest {
    private static UrlPreviewDto extract(String html, String url) {
        Document doc = Jsoup.parse(html, url);
        return ProductExtractor.extract(doc, url);
    }

    @Test
    void jsonLdProduitAvecOffre() {
        String html = "<html><head><title>Boutique</title><script type=\"application/ld+json\">"
                + "{\"@context\":\"https://schema.org\",\"@graph\":[{\"@type\":\"WebSite\",\"name\":\"X\"},"
                + "{\"@type\":[\"Product\"],\"name\":\"Lego Faucon\",\"description\":\"Un set\","
                + "\"image\":[\"/img/a.jpg\"],\"offers\":{\"@type\":\"Offer\",\"price\":\"79.99\",\"priceCurrency\":\"EUR\"}}]}"
                + "</script></head><body></body></html>";
        UrlPreviewDto d = extract(html, "https://shop.example.com/p/1");
        assertEquals("Lego Faucon", d.getTitle());
        assertEquals("Un set", d.getDescription());
        assertEquals("https://shop.example.com/img/a.jpg", d.getImage());
        assertEquals("79.99", d.getPrice());
        assertEquals("EUR", d.getCurrency());
        assertEquals("shop.example.com", d.getSiteName());
    }

    @Test
    void jsonLdOffresMultiplesEtAggregate() {
        String html = "<script type=\"application/ld+json\">{\"@type\":\"Product\",\"name\":\"N\","
                + "\"offers\":{\"@type\":\"AggregateOffer\",\"lowPrice\":12.5,\"priceCurrency\":\"EUR\"}}</script>";
        UrlPreviewDto d = extract(html, "https://a.example.com/");
        assertEquals("12.5", d.getPrice());
    }

    @Test
    void openGraphQuandPasDeJsonLd() {
        String html = "<head><meta property=\"og:title\" content=\"Casque\"><meta property=\"og:image\" content=\"https://cdn.example.com/c.png\">"
                + "<meta property=\"og:description\" content=\"Super\"><meta property=\"product:price:amount\" content=\"1 229,50\">"
                + "<meta property=\"product:price:currency\" content=\"EUR\"><meta property=\"og:site_name\" content=\"Magasin\"></head>";
        UrlPreviewDto d = extract(html, "https://magasin.example.com/x");
        assertEquals("Casque", d.getTitle());
        assertEquals("1229.50", d.getPrice());
        assertEquals("Magasin", d.getSiteName());
        assertEquals("https://cdn.example.com/c.png", d.getImage());
    }

    @Test
    void jsonLdInvalideRetombeSurOpenGraph() {
        String html = "<head><script type=\"application/ld+json\">{pas du json</script><meta property=\"og:title\" content=\"OK\"></head>";
        assertEquals("OK", extract(html, "https://a.example.com/").getTitle());
    }

    @Test
    void twitterEtMicrodata() {
        String html = "<head><meta name=\"twitter:title\" content=\"Tw\"></head><body>"
                + "<div itemscope itemtype=\"https://schema.org/Product\"><span itemprop=\"name\">Micro</span>"
                + "<img itemprop=\"image\" src=\"/m.jpg\"><span itemprop=\"price\" content=\"5.00\"></span>"
                + "<meta itemprop=\"priceCurrency\" content=\"EUR\"></div></body>";
        UrlPreviewDto d = extract(html, "https://a.example.com/p");
        assertEquals("Tw", d.getTitle());
        assertEquals("5.00", d.getPrice());
        assertEquals("https://a.example.com/m.jpg", d.getImage());
    }

    @Test
    void htmlDeBase() {
        UrlPreviewDto d = extract("<html><head><title> Ma page </title><meta name=\"description\" content=\"desc\"></head></html>",
                "https://www.exemple.fr/a");
        assertEquals("Ma page", d.getTitle());
        assertEquals("desc", d.getDescription());
        assertNull(d.getPrice());
        assertNull(d.getImage());
        assertEquals("exemple.fr", d.getSiteName());
    }

    @Test
    void refuseImagesNonHttp() {
        String html = "<head><meta property=\"og:image\" content=\"javascript:alert(1)\"><meta property=\"og:title\" content=\"T\"></head>";
        assertNull(extract(html, "https://a.example.com/").getImage());
        String data = "<head><meta property=\"og:image\" content=\"data:image/png;base64,AAAA\"></head>";
        assertNull(extract(data, "https://a.example.com/").getImage());
    }

    @Test
    void pageAmazon() {
        String html = "<html><head><title>Sony WH : Amazon.fr: Musique</title></head><body>"
                + "<span id=\"productTitle\" class=\"a-size-medium\">   Sony WH-1000XM5 Casque   </span>"
                + "<span class=\"a-price a-text-price\"><span class=\"a-offscreen\">349,00&nbsp;€</span></span>"
                + "<div id=\"corePrice_feature_div\"><span class=\"a-price\"><span class=\"a-offscreen\">229,77&nbsp;€</span></span></div>"
                + "<img id=\"landingImage\" src=\"https://m.media-amazon.com/images/I/low.jpg\" data-old-hires=\"https://m.media-amazon.com/images/I/61hgACWSwHL._AC_SL1500_.jpg\">"
                + "</body></html>";
        UrlPreviewDto d = extract(html, "https://www.amazon.fr/dp/B0BXM22X99");
        assertEquals("Sony WH-1000XM5 Casque", d.getTitle());
        assertEquals("229.77", d.getPrice());
        assertEquals("EUR", d.getCurrency());
        assertEquals("https://m.media-amazon.com/images/I/61hgACWSwHL._AC_SL1500_.jpg", d.getImage());
        assertEquals("Amazon", d.getSiteName());
    }

    @Test
    void pageAmazonImageDynamique() {
        String html = "<span id=\"productTitle\">T</span><img id=\"landingImage\" data-a-dynamic-image='{\"https://m.media-amazon.com/images/I/x.jpg\":[500,500]}'>";
        assertEquals("https://m.media-amazon.com/images/I/x.jpg", extract(html, "https://www.amazon.com/dp/1").getImage());
    }

    @Test
    void detecteLesPagesDeBlocage() {
        assertTrue(ProductExtractor.isBlocked(Jsoup.parse("<title>Robot Check</title>")));
        assertTrue(ProductExtractor.isBlocked(Jsoup.parse("<title>Amazon CAPTCHA</title>")));
        assertFalse(ProductExtractor.isBlocked(Jsoup.parse("<title>Un produit</title>")));
    }

    @Test
    void normalisePrix() {
        assertEquals("229.77", ProductExtractor.normalizePrice("229,77 €"));
        assertEquals("1229.77", ProductExtractor.normalizePrice("1 229,77 €"));
        assertEquals("1229.77", ProductExtractor.normalizePrice("$1,229.77"));
        assertEquals("1229", ProductExtractor.normalizePrice("1.229"));
        assertEquals("50", ProductExtractor.normalizePrice("50"));
        assertNull(ProductExtractor.normalizePrice("gratuit"));
    }
}
