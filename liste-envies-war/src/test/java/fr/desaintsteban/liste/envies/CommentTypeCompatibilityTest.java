package fr.desaintsteban.liste.envies;

import fr.desaintsteban.liste.envies.dto.CommentDto;
import fr.desaintsteban.liste.envies.enums.CommentType;
import fr.desaintsteban.liste.envies.model.Comment;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** Les commentaires enregistres avant le renommage (PRIVATE, OWNER) restent lisibles. */
public class CommentTypeCompatibilityTest {

    @Test
    @SuppressWarnings("deprecation")
    public void lesAnciensNomsDonnentLesNouveaux() {
        assertThat(CommentType.PRIVATE.canonical()).isEqualTo(CommentType.PARTICIPANTS);
        assertThat(CommentType.OWNER.canonical()).isEqualTo(CommentType.ALL);
        assertThat(CommentType.OWNERS.canonical()).isEqualTo(CommentType.OWNERS);
        assertThat(CommentType.PUBLIC.canonical()).isEqualTo(CommentType.PUBLIC);
        assertThat(CommentType.canonical(null)).isNull();
    }

    @Test
    @SuppressWarnings("deprecation")
    public void unCommentaireEnregistreAvecUnAncienNomEstLuAvecLeNouveau() throws Exception {
        Comment ancien = new Comment();
        java.lang.reflect.Field champ = Comment.class.getDeclaredField("type");
        champ.setAccessible(true);
        champ.set(ancien, CommentType.OWNER); // comme relu depuis le datastore
        assertThat(ancien.getType()).isEqualTo(CommentType.ALL);
        assertThat(ancien.toDto().getType()).isEqualTo(CommentType.ALL);
        champ.set(ancien, CommentType.PRIVATE);
        assertThat(ancien.toDto().getType()).isEqualTo(CommentType.PARTICIPANTS);
    }

    @Test
    @SuppressWarnings("deprecation")
    public void unClientQuiEnvoieEncoreUnAncienNomEstCompris() {
        CommentDto dto = new CommentDto();
        dto.setType(CommentType.PRIVATE);
        assertThat(dto.getType()).isEqualTo(CommentType.PARTICIPANTS);
        dto.setType(CommentType.OWNER);
        assertThat(dto.getType()).isEqualTo(CommentType.ALL);
        assertThat(Comment.fromDto(dto, true).getType()).isEqualTo(CommentType.ALL);
    }
}
