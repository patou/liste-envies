package fr.desaintsteban.liste.envies.util;

import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;

/**
 * Protections SSRF : n'autorise que http(s) vers des adresses publiques.
 */
public final class UrlSafety {
    private UrlSafety() {
    }

    /** Lève IllegalArgumentException si l'URL ne doit pas être appelée par le serveur. */
    public static void check(URI uri) {
        String scheme = uri.getScheme();
        if (scheme == null || !(scheme.equalsIgnoreCase("http") || scheme.equalsIgnoreCase("https"))) {
            throw new IllegalArgumentException("Seuls les liens http(s) sont acceptés");
        }
        if (uri.getUserInfo() != null) {
            throw new IllegalArgumentException("Lien non autorisé");
        }
        String host = uri.getHost();
        if (host == null || host.isBlank()) {
            throw new IllegalArgumentException("Lien invalide");
        }
        int port = uri.getPort();
        if (port != -1 && port != 80 && port != 443) {
            throw new IllegalArgumentException("Port non autorisé");
        }
        InetAddress[] addresses;
        try {
            addresses = InetAddress.getAllByName(host);
        } catch (UnknownHostException e) {
            throw new IllegalArgumentException("Site introuvable");
        }
        for (InetAddress address : addresses) {
            if (isForbidden(address)) {
                throw new IllegalArgumentException("Adresse non autorisée");
            }
        }
    }

    public static boolean isForbidden(InetAddress a) {
        if (a.isAnyLocalAddress() || a.isLoopbackAddress() || a.isLinkLocalAddress()
                || a.isSiteLocalAddress() || a.isMulticastAddress()) {
            return true;
        }
        byte[] b = a.getAddress();
        if (b.length == 16 && estIpv4Mappee(b)) {
            // ::ffff:a.b.c.d : on applique les règles IPv4 aux 4 derniers octets
            byte[] ipv4 = new byte[4];
            System.arraycopy(b, 12, ipv4, 0, 4);
            try {
                if (isForbidden(InetAddress.getByAddress(ipv4))) {
                    return true;
                }
            } catch (java.net.UnknownHostException e) {
                return true;
            }
            b = ipv4;
        }
        if (b.length == 4) {
            int b0 = b[0] & 0xff;
            int b1 = b[1] & 0xff;
            // 100.64.0.0/10 (CGNAT), 0.0.0.0/8, 192.0.0.0/24, 198.18.0.0/15, 240.0.0.0/4
            return b0 == 0 || (b0 == 100 && b1 >= 64 && b1 <= 127)
                    || (b0 == 192 && b1 == 0 && (b[2] & 0xff) == 0)
                    || (b0 == 198 && (b1 == 18 || b1 == 19))
                    || b0 >= 240;
        }
        // IPv6 unique local fc00::/7
        return (b[0] & 0xfe) == 0xfc;
    }

    private static boolean estIpv4Mappee(byte[] b) {
        for (int i = 0; i < 10; i++) {
            if (b[i] != 0) {
                return false;
            }
        }
        return b[10] == (byte) 0xff && b[11] == (byte) 0xff;
    }
}
