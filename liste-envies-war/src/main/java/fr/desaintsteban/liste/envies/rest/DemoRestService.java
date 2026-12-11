package fr.desaintsteban.liste.envies.rest;

import fr.desaintsteban.liste.envies.dto.WishDto;
import fr.desaintsteban.liste.envies.service.DemoCatalog;
import fr.desaintsteban.liste.envies.util.ServletUtils;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;

import java.util.List;

@Path("/demo")
@Produces(MediaType.APPLICATION_JSON)
public class DemoRestService {
    @GET
    @Path("/preview-wishes")
    public List<WishDto> previewWishes() {
        ServletUtils.getUserConnected();
        return DemoCatalog.apercu();
    }
}
