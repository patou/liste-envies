package fr.desaintsteban.liste.envies.model;

import fr.desaintsteban.liste.envies.dto.CommentDto;
import fr.desaintsteban.liste.envies.dto.PersonDto;
import fr.desaintsteban.liste.envies.enums.CommentAudience;
import fr.desaintsteban.liste.envies.enums.CommentType;
import fr.desaintsteban.liste.envies.util.EncodeUtils;

import java.util.ArrayList;
import java.util.Date;
import java.util.List;

/**
 *
 */
public class Comment {

    private Person from;

    private Date date;

    private String text;

    private CommentType type = CommentType.PRIVATE;

    /** Identifiant, pour pouvoir répondre. Absent des anciens commentaires. */
    private String id;

    /** Audience restreinte. Nulle pour un commentaire classique (le type s'applique alors). */
    private CommentAudience audience;

    /** Emails des destinataires (hors auteur), fixés par le serveur. */
    private List<String> recipients;

    /** Identifiant du commentaire auquel celui-ci répond. */
    private String replyTo;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public CommentAudience getAudience() { return audience; }
    public void setAudience(CommentAudience audience) { this.audience = audience; }
    public List<String> getRecipients() { return recipients; }
    public void setRecipients(List<String> recipients) { this.recipients = recipients; }
    public String getReplyTo() { return replyTo; }
    public void setReplyTo(String replyTo) { this.replyTo = replyTo; }

    public Person getFrom() {
        return from;
    }

    public void setFrom(Person from) {
        this.from = from;
    }

    public Date getDate() {
        return date;
    }

    public void setDate(Date date) {
        this.date = date != null ? date : new Date();
    }

    public String getText() {
        return EncodeUtils.decode(text);
    }

    public void setText(String text) {
        this.text = EncodeUtils.encode(text);
    }

    public CommentType getType() {
        return type;
    }

    public void setType(CommentType type) {
        this.type = type != null ? type : CommentType.PRIVATE;
    }

    public Comment() {

    }

    /**
     * Add a new Comment
     * @param from
     * @param text
     * @param type
     */
    public Comment(PersonDto from, String text, CommentType type) {
        this(new Person(from.getEmail(), from.getName(), true), text, type);
    }

    public Comment(Person from, String text, CommentType type) {
        this.text = EncodeUtils.encode(text);
        this.from = from;
        this.type = type != null ? type : CommentType.PRIVATE;
        this.date = new Date();
    }

    public CommentDto toDto() {
        CommentDto commentDto = new CommentDto();
        commentDto.setText(getText());
        Person person = getFrom();
        if (person != null) {
            PersonDto personDto = new PersonDto();
            personDto.setEmail(person.getEmail());
            personDto.setName(person.getName());
            commentDto.setFrom(personDto);
        }
        commentDto.setType(getType());
        commentDto.setDate(getDate());
        commentDto.setId(getId());
        commentDto.setAudience(getAudience());
        commentDto.setRecipients(getRecipients() != null ? new ArrayList<>(getRecipients()) : null);
        commentDto.setReplyTo(getReplyTo());
        return commentDto;
    }

    public static Comment fromDto(CommentDto dto, boolean encode) {
        if (dto != null) {
            Comment comment = new Comment();
            comment.setText(dto.getText());
            comment.setDate(dto.getDate());
            comment.setFrom(Person.fromDto(dto.getFrom(), encode));
            comment.setType(dto.getType());
            comment.setId(dto.getId());
            comment.setAudience(dto.getAudience());
            comment.setRecipients(dto.getRecipients());
            comment.setReplyTo(dto.getReplyTo());
            return comment;
        }
        return null;
    }
}
