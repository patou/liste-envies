package fr.desaintsteban.liste.envies.rest;

import fr.desaintsteban.liste.envies.dto.UrlPreviewDto;
import fr.desaintsteban.liste.envies.model.AppUser;
import fr.desaintsteban.liste.envies.service.UrlPreviewService;
import fr.desaintsteban.liste.envies.util.ServletUtils;

import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import java.util.Map;
import java.util.logging.Logger;

/** Aperçu d'un produit à partir de son lien, pour ajouter une envie en collant une URL. */
@Path("/url-preview")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class UrlPreviewRestService {
    private static final Logger LOGGER = Logger.getLogger(UrlPreviewRestService.class.getName());

    @POST
    public UrlPreviewDto preview(Map<String, String> body) {
        final AppUser user = ServletUtils.getUserConnected();
        try {
            UrlPreviewService.checkRateLimit(user.getEmail() != null ? user.getEmail() : "anonyme");
            return UrlPreviewService.preview(body == null ? null : body.get("url"));
        } catch (UrlPreviewService.PreviewException e) {
            LOGGER.info("Aperçu refusé (" + e.getStatus() + ") : " + e.getMessage());
            throw new WebApplicationException(Response.status(e.getStatus())
                    .entity(Map.of("message", e.getMessage()))
                    .type(MediaType.APPLICATION_JSON).build());
        }
    }
}
