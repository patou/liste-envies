package fr.desaintsteban.liste.envies.dto;

import fr.desaintsteban.liste.envies.enums.DigestFrequency;
import fr.desaintsteban.liste.envies.enums.NotificationType;

import java.util.List;

/** Préférences de notification de l'utilisateur connecté : récapitulatif par e-mail (fréquence et types). */
public class NotificationPreferencesDto {
    private DigestFrequency digestFrequency;
    private List<NotificationType> digestTypes;

    public NotificationPreferencesDto() { }

    public NotificationPreferencesDto(DigestFrequency digestFrequency, List<NotificationType> digestTypes) {
        this.digestFrequency = digestFrequency;
        this.digestTypes = digestTypes;
    }

    public DigestFrequency getDigestFrequency() {
        return digestFrequency;
    }

    public void setDigestFrequency(DigestFrequency digestFrequency) {
        this.digestFrequency = digestFrequency;
    }

    public List<NotificationType> getDigestTypes() {
        return digestTypes;
    }

    public void setDigestTypes(List<NotificationType> digestTypes) {
        this.digestTypes = digestTypes;
    }
}
