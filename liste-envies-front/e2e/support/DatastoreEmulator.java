// Démarre l’émulateur Datastore (même helper que les tests Java) sur le port 8081, pour les tests e2e.
import com.google.cloud.datastore.testing.LocalDatastoreHelper;
public class DatastoreEmulator {
  public static void main(String[] a) throws Exception {
    LocalDatastoreHelper h = LocalDatastoreHelper.newBuilder().setConsistency(1.0).setPort(8081).build();
    h.start();
    System.out.println("DATASTORE READY on " + h.getPort());
    Thread.currentThread().join();
  }
}
