package fr.desaintsteban.liste.envies.dto;

/**
 * Informations produit extraites d'une page web, pour pré-remplir une envie.
 * L'image reste un lien vers le site externe : rien n'est stocké chez nous.
 */
public class UrlPreviewDto {
    private String url;
    private String title;
    private String description;
    private String price;
    private String currency;
    private String image;
    private String siteName;

    public String getUrl() { return url; }
    public void setUrl(String url) { this.url = url; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getPrice() { return price; }
    public void setPrice(String price) { this.price = price; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public String getImage() { return image; }
    public void setImage(String image) { this.image = image; }
    public String getSiteName() { return siteName; }
    public void setSiteName(String siteName) { this.siteName = siteName; }
}
