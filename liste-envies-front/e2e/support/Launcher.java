import jakarta.servlet.*;
import org.eclipse.jetty.server.Server;
import org.eclipse.jetty.server.ServerConnector;
import org.eclipse.jetty.ee10.webapp.WebAppContext;
import com.google.apphosting.api.ApiProxy;
import java.lang.reflect.Proxy;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

public class Launcher {
  static ApiProxy.Environment env() {
    Map<String,Object> attrs = new ConcurrentHashMap<>();
    return (ApiProxy.Environment) Proxy.newProxyInstance(Launcher.class.getClassLoader(), new Class[]{ApiProxy.Environment.class},
      (p, m, a) -> switch (m.getName()) {
        case "getAppId" -> "demo-liste-envies";
        case "getModuleId" -> "default";
        case "getVersionId" -> "1";
        case "getAuthDomain" -> "gmail.com";
        case "isLoggedIn", "isAdmin" -> false;
        case "getEmail", "getRequestNamespace" -> "";
        case "getAttributes" -> attrs;
        case "getRemainingMillis" -> 60000L;
        default -> null;
      });
  }
  public static class EnvFilter implements Filter {
    public void doFilter(ServletRequest rq, ServletResponse rs, FilterChain ch) throws java.io.IOException, ServletException {
      ApiProxy.setEnvironmentForCurrentThread(env());
      try { ch.doFilter(rq, rs); } finally { ApiProxy.clearEnvironmentForCurrentThread(); }
    }
  }
  public static void main(String[] args) throws Exception {
    int port = Integer.parseInt(args[1]);
    Server server = new Server();
    ServerConnector c = new ServerConnector(server); c.setPort(port); server.addConnector(c);
    WebAppContext ctx = new WebAppContext();
    ctx.setContextPath("/");
    ctx.setBaseResourceAsString(args[0]);
    ctx.setParentLoaderPriority(true);
    // Environnement App Engine factice par requête (UserService.isUserLoggedIn exige un environnement).
    ctx.addFilter(EnvFilter.class, "/*", EnumSet.of(DispatcherType.REQUEST));
    server.setHandler(ctx);
    server.start();
    System.out.println("BACKEND READY " + port);
    server.join();
  }
}
