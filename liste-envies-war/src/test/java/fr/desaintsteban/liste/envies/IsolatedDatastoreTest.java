package fr.desaintsteban.liste.envies;

import com.google.cloud.datastore.testing.LocalDatastoreHelper;
import com.googlecode.objectify.ObjectifyService;
import fr.desaintsteban.liste.envies.model.AppUser;
import fr.desaintsteban.liste.envies.model.Notification;
import fr.desaintsteban.liste.envies.model.Wish;
import fr.desaintsteban.liste.envies.model.WishList;
import fr.desaintsteban.liste.envies.service.OfyService;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;

import java.io.Closeable;
import java.io.IOException;

/**
 * Base de tests Datastore avec son propre émulateur par classe (comme WishServiceTest), pour ne pas dépendre
 * de l'ordre d'exécution des autres classes : chacune réinitialise Objectify sur son émulateur puis l'arrête.
 */
public abstract class IsolatedDatastoreTest {
    private static LocalDatastoreHelper datastoreHelper;
    private Closeable closable;

    @BeforeAll
    public static void demarrerDatastore() throws IOException, InterruptedException {
        System.setProperty("GOOGLE_CLOUD_PROJECT", "test-project");
        datastoreHelper = LocalDatastoreHelper.create(1.0);
        datastoreHelper.start();
        System.setProperty("DATASTORE_EMULATOR_HOST", "localhost:" + datastoreHelper.getPort());
        System.setProperty("DATASTORE_PROJECT_ID", "test-project");
        ObjectifyService.init();
        ObjectifyService.factory().register(AppUser.class);
        ObjectifyService.factory().register(Wish.class);
        ObjectifyService.factory().register(WishList.class);
        ObjectifyService.factory().register(Notification.class);
    }

    @BeforeEach
    public void viderDatastore() throws IOException {
        datastoreHelper.reset();
        closable = OfyService.begin();
    }

    @AfterEach
    public void fermerSession() throws IOException {
        if (closable != null) {
            closable.close();
        }
    }

    @AfterAll
    public static void arreterDatastore() throws IOException, InterruptedException, java.util.concurrent.TimeoutException {
        if (datastoreHelper != null) {
            datastoreHelper.stop();
            datastoreHelper = null;
        }
    }
}
