package fr.desaintsteban.liste.envies.dto;

import fr.desaintsteban.liste.envies.enums.CommentAudience;
import fr.desaintsteban.liste.envies.enums.CommentType;

import java.util.Date;
import java.util.List;

/**
 *
 */
public class CommentDto {
    private Date date;

    private String text;

    private PersonDto from;

    private CommentType type;

    private String id;

    private CommentAudience audience;

    /** En entrée : personnes choisies (SELECTED). En sortie : renseigné pour l'auteur seulement. */
    private List<String> recipients;

    private String replyTo;

    /** En sortie : nombre de personnes qui voient le commentaire, auteur compris. */
    private Integer viewerCount;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public CommentAudience getAudience() { return audience; }
    public void setAudience(CommentAudience audience) { this.audience = audience; }
    public List<String> getRecipients() { return recipients; }
    public void setRecipients(List<String> recipients) { this.recipients = recipients; }
    public String getReplyTo() { return replyTo; }
    public void setReplyTo(String replyTo) { this.replyTo = replyTo; }
    public Integer getViewerCount() { return viewerCount; }
    public void setViewerCount(Integer viewerCount) { this.viewerCount = viewerCount; }

    public Date getDate() {
        return date;
    }

    public void setDate(Date date) {
        this.date = date != null ? date : new Date();
    }

    public String getText() {
        return text;
    }

    public void setText(String text) {
        this.text = text;
    }

    public PersonDto getFrom() {
        return from;
    }

    public void setFrom(PersonDto from) {
        this.from = from;
    }

    public CommentType getType() {
        return type;
    }

    public void setType(CommentType type) {
        this.type = type;
    }

    public CommentDto() {

    }
    /**
     * Add a new Comment
     * @param from
     * @param text
     * @param date
     * @param type
     */
    public CommentDto(PersonDto from, String text, Date date, CommentType type) {
        this.from = from;
        this.text = text;
        this.date = date;
        this.type = type;
    }
}
