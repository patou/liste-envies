package fr.desaintsteban.liste.envies.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import fr.desaintsteban.liste.envies.dto.WishDto;
import fr.desaintsteban.liste.envies.dto.WishListDto;

import java.io.IOException;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Exemples en lecture seule, sans compte, Datastore ni envoi de notification. */
public final class DemoCatalog {
    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final List<Exemple> EXEMPLES = Arrays.stream(lire("catalogue", String[].class))
            .map(nom -> lire(nom, Exemple.class)).toList();
    private static final Map<String, Exemple> PAR_NOM = EXEMPLES.stream()
            .collect(Collectors.toUnmodifiableMap(exemple -> exemple.liste().getName(), Function.identity()));
    private static final List<WishDto> APERCU = List.of(lire("apercu", WishDto[].class));

    private DemoCatalog() { }

    public record Exemple(WishListDto liste, List<WishDto> envies) { }

    public static List<WishListDto> listes() {
        return EXEMPLES.stream().map(Exemple::liste).toList();
    }

    public static Exemple exemple(String nom) {
        return PAR_NOM.get(nom);
    }

    public static List<WishDto> apercu() {
        return APERCU;
    }

    private static <T> T lire(String fichier, Class<T> type) {
        try (var flux = DemoCatalog.class.getResourceAsStream("/demo/" + fichier + ".json")) {
            if (flux == null) throw new IllegalStateException("Exemple introuvable : " + fichier);
            return MAPPER.readValue(flux, type);
        } catch (IOException e) {
            throw new IllegalStateException("Exemple invalide : " + fichier, e);
        }
    }
}
