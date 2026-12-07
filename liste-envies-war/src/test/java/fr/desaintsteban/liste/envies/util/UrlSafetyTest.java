package fr.desaintsteban.liste.envies.util;

import org.junit.jupiter.api.Test;

import java.net.InetAddress;
import java.net.URI;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class UrlSafetyTest {
    @Test
    void refuseAdressesPriveesEtMetadata() throws Exception {
        for (String ip : new String[]{"127.0.0.1", "10.1.2.3", "192.168.0.5", "172.16.0.1", "169.254.169.254",
                "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1"}) {
            assertTrue(UrlSafety.isForbidden(InetAddress.getByName(ip)), ip);
        }
    }

    @Test
    void refuseAdressesIpv4MappeesEnIpv6() throws Exception {
        for (String ip : new String[]{"::ffff:127.0.0.1", "::ffff:10.0.0.1", "::ffff:169.254.169.254", "::ffff:100.64.0.1"}) {
            assertTrue(UrlSafety.isForbidden(InetAddress.getByName(ip)), ip);
        }
        // Forme explicite sur 16 octets, quelle que soit la version de Java
        byte[] mappee = new byte[16];
        mappee[10] = (byte) 0xff;
        mappee[11] = (byte) 0xff;
        mappee[12] = 127;
        mappee[15] = 1;
        assertTrue(UrlSafety.isForbidden(InetAddress.getByAddress(mappee)));
        mappee[12] = 8;
        mappee[13] = 8;
        mappee[14] = 8;
        mappee[15] = 8;
        assertFalse(UrlSafety.isForbidden(InetAddress.getByAddress(mappee)));
    }

    @Test
    void accepteAdressesPubliques() throws Exception {
        assertFalse(UrlSafety.isForbidden(InetAddress.getByName("8.8.8.8")));
        assertFalse(UrlSafety.isForbidden(InetAddress.getByName("93.184.216.34")));
    }

    @Test
    void refuseSchemasPortsEtIdentifiants() {
        assertThrows(IllegalArgumentException.class, () -> UrlSafety.check(URI.create("file:///etc/passwd")));
        assertThrows(IllegalArgumentException.class, () -> UrlSafety.check(URI.create("ftp://example.com/x")));
        assertThrows(IllegalArgumentException.class, () -> UrlSafety.check(URI.create("http://127.0.0.1/")));
        assertThrows(IllegalArgumentException.class, () -> UrlSafety.check(URI.create("http://[::1]/")));
        assertThrows(IllegalArgumentException.class, () -> UrlSafety.check(URI.create("http://169.254.169.254/latest/meta-data")));
        assertThrows(IllegalArgumentException.class, () -> UrlSafety.check(URI.create("http://example.com:8080/")));
        assertThrows(IllegalArgumentException.class, () -> UrlSafety.check(URI.create("http://user:pw@example.com/")));
        assertThrows(IllegalArgumentException.class, () -> UrlSafety.check(URI.create("http://localhost/")));
    }
}
