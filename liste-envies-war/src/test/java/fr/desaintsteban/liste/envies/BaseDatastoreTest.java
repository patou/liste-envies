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
 * Base des tests qui ont besoin d'un émulateur Datastore. Chaque classe de test démarre le sien et réinitialise
 * Objectify dessus (comme WishServiceTest) : un émulateur partagé entre classes entre en conflit avec ceux que
 * d'autres classes démarrent dans la même JVM (erreurs « Datastore I/O error » selon l'ordre d'exécution).
 */
public abstract class BaseDatastoreTest {
    private static LocalDatastoreHelper datastoreHelper;
    protected Closeable closable;

    @BeforeAll
    public static synchronized void setUpDatastore() throws IOException, InterruptedException {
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
    public void setUpTest() throws IOException {
        datastoreHelper.reset();
        closable = OfyService.begin();
    }

    @AfterEach
    public void tearDownTest() {
        try {
            if (closable != null) {
                closable.close();
            }
        } catch (IOException e) {
            e.printStackTrace();
        }
    }

    @AfterAll
    public static synchronized void tearDownDatastore()
            throws IOException, InterruptedException, java.util.concurrent.TimeoutException {
        if (datastoreHelper != null) {
            datastoreHelper.stop();
            datastoreHelper = null;
        }
    }
}
