package fr.desaintsteban.liste.envies.model;

import fr.desaintsteban.liste.envies.dto.CommentDto;
import fr.desaintsteban.liste.envies.dto.PersonDto;
import fr.desaintsteban.liste.envies.enums.CommentType;
import fr.desaintsteban.liste.envies.util.EncodeUtils;

import java.util.Date;

/**
 *
 */
public class Comment {

    private Person from;

    private Date date;

    private String text;

    private CommentType type = CommentType.PARTICIPANTS;

    /** Identifiant, pour pouvoir répondre. Absent des anciens commentaires. */
    private String id;

    /** Identifiant du commentaire auquel celui-ci répond : la réponse copie sa visibilité. */
    private String replyTo;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    /**
     * Identifiant utilisable pour répondre : celui du commentaire, ou pour un ancien commentaire sans
     * identifiant un identifiant stable calculé depuis son auteur, sa date et son texte.
     */
    public String getIdOrLegacy() {
        if (id != null) {
            return id;
        }
        try {
            java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-1");
            String source = (from != null ? from.getEmail() : "") + "|" + (date != null ? date.getTime() : 0) + "|" + text;
            StringBuilder sb = new StringBuilder("legacy-");
            for (byte b : md.digest(source.getBytes(java.nio.charset.StandardCharsets.UTF_8))) {
                sb.append(String.format("%02x", b));
            }
            return sb.substring(0, 23);
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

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
        // Les commentaires enregistrés avant le renommage portent encore PRIVATE ou OWNER.
        return type != null ? type.canonical() : null;
    }

    public void setType(CommentType type) {
        this.type = type != null ? type.canonical() : CommentType.PARTICIPANTS;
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
        this.type = type != null ? type.canonical() : CommentType.PARTICIPANTS;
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
        commentDto.setId(getIdOrLegacy());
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
            comment.setReplyTo(dto.getReplyTo());
            return comment;
        }
        return null;
    }
}
