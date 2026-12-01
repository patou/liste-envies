import { createServer, Server } from "node:http";
import type { AddressInfo } from "node:net";
import { initializeApp, deleteApp, FirebaseApp } from "firebase/app";
import { Auth, connectAuthEmulator, initializeAuth, inMemoryPersistence } from "firebase/auth";

/**
 * Isolation de Firebase Auth pour les tests : le vrai SDK tourne (vraies fonctions
 * signInWithEmailAndPassword, createUserWithEmailAndPassword, ...), mais les appels
 * réseau vers l'API REST Identity Toolkit sont interceptés. Aucun appel réel.
 */
export interface FakeBackend {
  accounts: Map<string, { password: string; displayName?: string; uid: string }>;
  calls: { endpoint: string; body: any }[];
}

function b64url(o: any) {
  return btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
}

export function fakeIdToken(uid: string, email: string, name?: string) {
  const now = Math.floor(Date.now() / 1000);
  return `${b64url({ alg: "none", typ: "JWT" })}.${b64url({
    iss: "https://securetoken.google.com/test",
    aud: "test",
    sub: uid,
    user_id: uid,
    email,
    name,
    iat: now,
    exp: now + 3600,
    firebase: { identities: {}, sign_in_provider: "password" }
  })}.sig`;
}

export function createFakeFirebase() {
  const backend: FakeBackend = { accounts: new Map(), calls: [] };
  let seq = 0;

  const json = (status: number, body: any) => Promise.resolve({ status, body });
  const err = (message: string) => json(400, { error: { code: 400, message } });

  const accountFromToken = (idToken: string) => {
    try {
      const payload = JSON.parse(atob(idToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      const email = payload.email as string;
      return { email, acc: backend.accounts.get(email)! };
    } catch {
      return null;
    }
  };

  const handle = (url: string, body: any): Promise<{ status: number; body: any }> => {
    const endpoint = new URL(url, "http://x").pathname.split("/").pop()!.split(":").pop()!;
    backend.calls.push({ endpoint, body });
    const session = (email: string, acc: { uid: string; displayName?: string }) => ({
      idToken: fakeIdToken(acc.uid, email, acc.displayName),
      refreshToken: "refresh",
      expiresIn: "3600",
      localId: acc.uid,
      email
    });
    switch (endpoint) {
      case "signInWithPassword": {
        const acc = backend.accounts.get(body.email);
        if (!acc) return err("EMAIL_NOT_FOUND");
        if (acc.password !== body.password) return err("INVALID_PASSWORD");
        return json(200, session(body.email, acc));
      }
      case "signUp": {
        if (backend.accounts.has(body.email)) return err("EMAIL_EXISTS");
        if (String(body.password).length < 6) return err("WEAK_PASSWORD : Password should be at least 6 characters");
        const acc = { password: body.password, uid: "uid" + ++seq } as any;
        backend.accounts.set(body.email, acc);
        return json(200, session(body.email, acc));
      }
      case "update": {
        const found = accountFromToken(body.idToken);
        if (!found) return err("INVALID_ID_TOKEN");
        const { email, acc } = found;
        if (body.displayName) acc.displayName = body.displayName;
        return json(200, { ...session(email, acc), displayName: acc.displayName, providerUserInfo: [] });
      }
      case "lookup": {
        const found = accountFromToken(body.idToken);
        const email = found?.email as string;
        const acc = found?.acc;
        return json(200, {
          users: acc
            ? [{ localId: acc.uid, email, displayName: acc.displayName, providerUserInfo: [], lastLoginAt: "0", createdAt: "0" }]
            : []
        });
      }
      case "token": {
        // rafraîchissement du jeton (securetoken) : le dernier compte connecté sert de référence
        const email = [...backend.accounts.keys()].pop()!;
        const acc = backend.accounts.get(email)!;
        return json(200, {
          id_token: fakeIdToken(acc.uid, email, acc.displayName),
          access_token: fakeIdToken(acc.uid, email, acc.displayName),
          refresh_token: "refresh",
          expires_in: "3600",
          user_id: acc.uid
        });
      }
      case "sendOobCode": {
        if (!backend.accounts.has(body.email)) return err("EMAIL_NOT_FOUND");
        return json(200, { email: body.email });
      }
      default:
        return err("OPERATION_NOT_ALLOWED");
    }
  };

  let server: Server | undefined;
  let app: FirebaseApp | undefined;
  let auth: Auth | undefined;
  return {
    backend,
    async create(): Promise<Auth> {
      server = createServer((req, res) => {
        let raw = "";
        req.on("data", c => (raw += c));
        req.on("end", async () => {
          let parsed: any = {};
          try {
            parsed = raw ? JSON.parse(raw) : {};
          } catch {
            parsed = Object.fromEntries(new URLSearchParams(raw));
          }
          const r = await handle(req.url || "", parsed);
          res.writeHead(r.status, { "Content-Type": "application/json" });
          res.end(JSON.stringify(r.body));
        });
      });
      await new Promise<void>(ok => server!.listen(0, "127.0.0.1", ok));
      const port = (server.address() as AddressInfo).port;
      app = initializeApp({ apiKey: "fake-key", projectId: "test" }, "test-" + Math.random());
      auth = initializeAuth(app, { persistence: inMemoryPersistence });
      connectAuthEmulator(auth, `http://127.0.0.1:${port}`, { disableWarnings: true });
      return auth;
    },
    async destroy() {
      if (app) await deleteApp(app);
      if (server) await new Promise<void>(ok => server!.close(() => ok()));
    }
  };
}
