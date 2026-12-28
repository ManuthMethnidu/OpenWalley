import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { exchangeRates } from "./rates";
import { Pool } from "pg";
import { attachDatabasePool } from "@neon/functions";
import { createRealtime, rawSql } from "@neon/realtime/server";

const accountLimit = 5000;
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
attachDatabasePool(pool);
const authBase = process.env.NEON_AUTH_BASE_URL!;
const key = Buffer.from(process.env.OW_VAULT_KEY!, "base64");
const origins = new Set([
  "https://openwalley.mteck.tech",
  "http://localhost:8419",
]);
const managedCookie = "__Secure-neon-auth.session_token";
const reply = (data, status = 200, cookies?: string | string[]) => {
  const headers = new Headers({ "Cache-Control": "no-store" });
  for (const c of Array.isArray(cookies) ? cookies : cookies ? [cookies] : [])
    headers.append("Set-Cookie", c);
  return Response.json(data, { status, headers });
};
class Problem extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
function auth(path: string, cookie?: string, body?: object, rawCookie?: string) {
  return fetch(authBase + path, {
    method: body ? "POST" : "GET",
    redirect: "error",
    signal: AbortSignal.timeout(25000),
    headers: {
      Origin: new URL(authBase).origin,
      "Content-Type": "application/json",
      ...(rawCookie
        ? { Cookie: rawCookie }
        : cookie
          ? { Cookie: managedCookie + "=" + cookie }
          : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}
function extractCookie(res: Response, names: string[]) {
  for (const line of res.headers.getSetCookie()) {
    const pair = line.split(";")[0];
    const eq = pair.indexOf("=");
    if (eq > 0 && names.includes(pair.slice(0, eq))) return pair.slice(eq + 1);
  }
}
function seal(id, revision, records) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(id + ":" + revision));
  const bytes = Buffer.concat([
    cipher.update(JSON.stringify(records)),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), bytes]);
}
function open(id, revision, bytes) {
  if (!bytes) return [];
  const cipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
  cipher.setAAD(Buffer.from(id + ":" + revision));
  cipher.setAuthTag(bytes.subarray(12, 28));
  return JSON.parse(
    Buffer.concat([
      cipher.update(bytes.subarray(28)),
      cipher.final(),
    ]).toString(),
  );
}
function validName(name) {
  return typeof name === "string" && name.trim() === name && name.length > 0 && name.length <= 48 && !(name in Object.prototype);
}
function validate(records) {
  const fields = new Set([
    "id",
    "title",
    "category",
    "account",
    "destination",
    "cents",
    "dateTime",
    "day",
    "label",
  ]);
  const ids = new Set();
  if (
    !Array.isArray(records) ||
    Buffer.byteLength(JSON.stringify(records)) > 1048576
  )
    throw new Problem(400, "Invalid ledger size.");
  for (const r of records) {
    if (
      !r ||
      Object.keys(r).some(
        (k) =>
          !fields.has(k) ||
          (k !== "cents" &&
            !(k === "day" && Number.isInteger(r.day)) &&
            typeof r[k] !== "string"),
      ) ||
      !r.id ||
      ids.has(r.id) ||
      typeof r.title !== "string" ||
      !validName(r.account) ||
      !["Food", "Travel", "Other", "Income", "Transfer", "Opening"].includes(
        r.category,
      ) ||
      !Number.isSafeInteger(r.cents) ||
      !r.cents ||
      Math.abs(r.cents) >= 1e11 ||
      (r.category !== "Opening" && (r.category === "Income") !== r.cents > 0) ||
      (r.category === "Transfer" &&
        (!validName(r.destination) ||
          r.account === r.destination))
    )
      throw new Problem(400, "Invalid ledger record.");
    ids.add(r.id);
  }
}
async function usage(db, event) {
  await db.query(
    "INSERT INTO ow_hosted.usage VALUES (CURRENT_DATE,$1,1) ON CONFLICT(day,event) DO UPDATE SET total=ow_hosted.usage.total+1",
    [event],
  );
}
async function ensureMember(db, userId: string, lockFirst: boolean, recordUsage: boolean) {
  // A previous signup may have reached Auth before the ledger transaction committed.
  if (
    !(
      await db.query("SELECT 1 FROM ow_hosted.members WHERE user_id=$1", [
        userId,
      ])
    ).rowCount
  ) {
    if (lockFirst) await db.query("SELECT pg_advisory_xact_lock(76401392)");
    const slot = await db.query(
      "INSERT INTO ow_hosted.members(user_id,slot) SELECT $1,n FROM generate_series(1,$2::integer) n WHERE NOT EXISTS (SELECT FROM ow_hosted.members m WHERE m.slot=n) ORDER BY n LIMIT 1 ON CONFLICT(user_id) DO NOTHING RETURNING slot",
      [userId, accountLimit],
    );
    if (
      !slot.rowCount &&
      !(
        await db.query("SELECT 1 FROM ow_hosted.members WHERE user_id=$1", [
          userId,
        ])
      ).rowCount
    )
      throw new Problem(503, "Hosted signup is full.");
    if (slot.rowCount && recordUsage) await usage(db, "signup");
  }
}
async function credentials(db, path, input, cookieAttrs) {
  const email = String(input.email || "")
    .trim()
    .toLowerCase();
  const signup = path === "signup";
  if (
    !/^[^@\s]{1,100}@[^@\s]{1,150}$/.test(email) ||
    typeof input.password !== "string" ||
    input.password.length < 12 ||
    input.password.length > 256
  )
    throw new Problem(
      signup ? 400 : 401,
      signup
        ? "Enter an email and a password of 12–256 characters."
        : "Invalid email or password.",
    );
  if (signup) {
    await db.query("SELECT pg_advisory_xact_lock(76401392)");
    const slots = await db.query("SELECT count(*) AS n FROM ow_hosted.members");
    if (Number(slots.rows[0].n) >= accountLimit)
      throw new Problem(503, "Hosted signup is full. Continue locally.");
  }
  const upstream = await auth(
    signup ? "/sign-up/email" : "/sign-in/email",
    undefined,
    {
      email,
      password: input.password,
      ...(signup ? { name: email.split("@")[0].slice(0, 32) } : {}),
    },
  );
  if (!upstream.ok)
    throw new Problem(
      upstream.status === 429 ? 429 : signup ? 400 : 401,
      upstream.status === 429
        ? "Try again shortly."
        : signup
          ? "Unable to register with those details."
          : "Invalid email or password.",
    );
  const { user } = await upstream.json();
  const cookie = extractCookie(upstream, [managedCookie]);
  if (!cookie || !user?.id)
    throw new Problem(403, "Verify your email and sign in.");
  await ensureMember(db, user.id, !signup, input.usage === true);
  return reply(
    { email: user.email },
    200,
    "ow_session=" + cookie + cookieAttrs + "; Max-Age=604800",
  );
}
function sealHandoff(cookie: string, email: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from("ow-native-handoff-v1"));
  const payload = JSON.stringify({ cookie, email, exp: Date.now() + 120000 });
  const bytes = Buffer.concat([cipher.update(payload), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString("base64url");
}
function openHandoff(token: string) {
  try {
    const raw = Buffer.from(token, "base64url");
    if (raw.length < 30 || raw.length > 4096) throw Error();
    const cipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
    cipher.setAAD(Buffer.from("ow-native-handoff-v1"));
    cipher.setAuthTag(raw.subarray(12, 28));
    const data = JSON.parse(
      Buffer.concat([cipher.update(raw.subarray(28)), cipher.final()]).toString(),
    );
    if (
      typeof data?.cookie !== "string" ||
      typeof data?.email !== "string" ||
      typeof data?.exp !== "number" ||
      data.exp < Date.now()
    )
      throw Error();
    return data as { cookie: string; email: string; exp: number };
  } catch {
    throw new Problem(401, "Sign-in handoff expired. Try signing in again.");
  }
}
async function googleStart(origin: string, input, cookieAttrs: string) {
  const qs = new URLSearchParams();
  if (input.setup === true) qs.set("setup", "1");
  if (input.native === true) qs.set("native", "1");
  const callbackURL = origin + "/sync.html" + (qs.size ? "?" + qs.toString() : "");
  const upstream = await auth("/sign-in/social", undefined, {
    provider: "google",
    callbackURL,
  });
  if (!upstream.ok)
    throw new Problem(
      upstream.status === 429 ? 429 : 503,
      upstream.status === 429
        ? "Try again shortly."
        : "Google sign-in is unavailable right now.",
    );
  const { url } = await upstream.json();
  const challenge = extractCookie(upstream, [
    "__Secure-neon-auth.session_challenge",
    "__Secure-neon-auth.session_challange",
  ]);
  if (
    !challenge ||
    typeof url !== "string" ||
    new URL(url).origin !== new URL(authBase).origin
  )
    throw new Problem(503, "Google sign-in is unavailable right now.");
  const secure = cookieAttrs.includes("; Secure") ? "; Secure" : "";
  return reply(
    { url },
    200,
    "ow_oauth_challenge=" +
      challenge +
      "; Path=/api; HttpOnly; SameSite=Strict" +
      secure +
      "; Max-Age=600",
  );
}
async function googleAuth(db, req: Request, input, cookieAttrs: string) {
  const verifier = typeof input.verifier === "string" ? input.verifier.trim() : "";
  if (!verifier || verifier.length > 2048)
    throw new Problem(400, "Invalid Google sign-in response.");
  const challenge = req.headers
    .get("Cookie")
    ?.match(/(?:^|;\s*)ow_oauth_challenge=([^;]+)/)?.[1];
  if (!challenge) throw new Problem(400, "Google sign-in expired. Try again.");
  const secure = cookieAttrs.includes("; Secure") ? "; Secure" : "";
  const clearChallenge =
    "ow_oauth_challenge=; Path=/api; HttpOnly; SameSite=Strict" +
    secure +
    "; Max-Age=0";
  const upstream = await auth(
    "/get-session?disableCookieCache=true&neon_auth_session_verifier=" +
      encodeURIComponent(verifier),
    undefined,
    undefined,
    "__Secure-neon-auth.session_challenge=" +
      challenge +
      "; __Secure-neon-auth.session_challange=" +
      challenge,
  );
  if (!upstream.ok)
    throw new Problem(401, "Google sign-in failed. Try again.");
  const { user } = await upstream.json();
  const cookie = extractCookie(upstream, [managedCookie]);
  if (!cookie || !user?.id || !user?.email)
    throw new Problem(401, "Google sign-in failed. Try again.");
  if (
    typeof input.expectedEmail === "string" &&
    input.expectedEmail &&
    input.expectedEmail !== user.email
  ) {
    await auth("/sign-out", cookie, {}).catch(() => {});
    throw new Problem(409, "This device ledger belongs to another account.");
  }
  await ensureMember(db, user.id, true, input.usage === true);
  if (input.native === true) {
    return reply(
      { email: user.email, handoff: sealHandoff(cookie, user.email) },
      200,
      clearChallenge,
    );
  }
  return reply({ email: user.email }, 200, [
    "ow_session=" + cookie + cookieAttrs + "; Max-Age=604800",
    clearChallenge,
  ]);
}
async function nativeClaim(db, input, cookieAttrs: string) {
  const token = typeof input.handoff === "string" ? input.handoff.trim() : "";
  if (!token) throw new Problem(400, "Missing sign-in handoff.");
  const { cookie, email } = openHandoff(token);
  const upstream = await auth("/get-session?disableCookieCache=true", cookie);
  if (!upstream.ok) throw new Problem(401, "Google sign-in expired. Try again.");
  const { user } = await upstream.json();
  if (!user?.id || user.email !== email)
    throw new Problem(401, "Google sign-in failed. Try again.");
  if (
    typeof input.expectedEmail === "string" &&
    input.expectedEmail &&
    input.expectedEmail !== user.email
  ) {
    throw new Problem(409, "This device ledger belongs to another account.");
  }
  await ensureMember(db, user.id, true, input.usage === true);
  return reply(
    { email: user.email },
    200,
    "ow_session=" + cookie + cookieAttrs + "; Max-Age=604800",
  );
}
async function handle(req: Request) {
  const route = new URL(req.url).pathname;
  if (route === "/api/rates" && req.method === "GET") return exchangeRates(pool);
  if (route === "/api/auth-options" && req.method === "GET")
    return reply({ googleClientId: "", googleOAuth: true, realtime: true, accountLimit });
  if (!route.startsWith("/api/") || req.method !== "POST")
    return reply({ error: "Unknown route." }, 404);
  const origin = req.headers.get("Origin") || "";
  if (
    !origins.has(origin) ||
    !req.headers.get("Content-Type")?.startsWith("application/json")
  )
    throw new Problem(403, "Use the configured app address.");
  const reader = req.body?.getReader(),
    chunks = [];
  let size = 0;
  if (!reader) throw new Problem(400, "Invalid request.");
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 2 * 1048576) {
      await reader.cancel();
      throw new Problem(413, "Request too large.");
    }
    chunks.push(value);
  }
  let input;
  try {
    input = JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    throw new Problem(400, "Invalid JSON.");
  }
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new Problem(400, "Invalid request.");
  const path = route.slice(5);
  const attrs =
    "; Path=/; HttpOnly; SameSite=Strict" +
    (origin.startsWith("https:") ? "; Secure" : "");
  if (path === "google-start") return await googleStart(origin, input, attrs);
  const cookie = req.headers
    .get("Cookie")
    ?.match(/(?:^|;\s*)ow_session=([^;]+)/)?.[1];
  const cleared = "ow_session=" + attrs + "; Max-Age=0";
  let user;
  if (!["signup", "login", "google", "native-claim"].includes(path)) {
    if (!cookie) throw new Problem(401, "Sign in to sync.");
    if (path === "logout") {
      const result = await auth("/sign-out", cookie, {});
      if (!result.ok) throw new Problem(503, "Sign-out unavailable.");
      return reply({}, 200, cleared);
    }
    const session = await auth("/get-session?disableCookieCache=true", cookie);
    if (!session.ok || !(user = (await session.json())?.user))
      throw new Problem(401, "Sign in to sync.");
    if (input.email !== user.email)
      throw new Problem(403, "This device ledger belongs to another account.");
  }
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    let result;
    if (!user)
      result =
        path === "google"
          ? await googleAuth(db, req, input, attrs)
          : path === "native-claim"
            ? await nativeClaim(db, input, attrs)
            : await credentials(db, path, input, attrs);
    else {
      const id = user.id;
      const member = await db.query(
        "SELECT revision,preferences FROM ow_hosted.members WHERE user_id=$1 FOR UPDATE",
        [id],
      );
      if (!member.rowCount) throw new Problem(403, "No hosted ledger.");
      const rev = member.rows[0].revision;
      if (path === "delete-account") {
        await db.query('DELETE FROM neon_auth."user" WHERE id=$1', [id]);
        result = reply({}, 200, cleared);
      } else if (path === "watch") {
        const database = (await db.query("SELECT current_database() AS name"))
          .rows[0].name;
        const rt = createRealtime({
          secret: process.env.OW_LIVE_SECRET!,
          db: database,
        });
        const query = rawSql(
          "SELECT revision FROM ow_hosted.members WHERE user_id=$1::uuid",
          [id],
        );
        result = reply({
          url: process.env.OW_LIVE_URL,
          query: await rt.seal({ query }),
        });
      } else if (path === "pull" || path === "push") {
        if (path === "push") {
          if (input.revision !== rev)
            throw new Problem(
              409,
              "Another device updated the ledger. Sync again.",
            );
          validate(input.records);
          if (input.preferences !== undefined && (!input.preferences || !/^[A-Z]{3}$/.test(input.preferences.currency) || !Array.isArray(input.preferences.accounts) || input.preferences.accounts.length>100 || !input.preferences.accounts.every(validName) || new Set(input.preferences.accounts).size!==input.preferences.accounts.length)) throw new Problem(400,"Invalid ledger preferences.");
          await db.query(
            "UPDATE ow_hosted.members SET revision=revision+1,preferences=coalesce($2::jsonb,preferences) WHERE user_id=$1",
            [id,input.preferences ? JSON.stringify({currency:input.preferences.currency,accounts:input.preferences.accounts}) : null],
          );
          if (input.usage === true) await usage(db, "upload");
        }
        await db.query("SET LOCAL ROLE ow_ledger_runtime");
        await db.query("SELECT set_config('ow.user_id',$1,true)", [id]);
        if (path === "pull") {
          const vault = await db.query(
            "SELECT ciphertext FROM ow_hosted.vaults WHERE user_id=$1",
            [id],
          );
          result = reply({
            revision: rev,
            records: open(id, rev, vault.rows[0]?.ciphertext),
            ...(member.rows[0].preferences ? {preferences:member.rows[0].preferences} : {}),
          });
        } else {
          await db.query(
            "INSERT INTO ow_hosted.vaults VALUES ($1,$2) ON CONFLICT(user_id) DO UPDATE SET ciphertext=excluded.ciphertext",
            [id, seal(id, rev + 1, input.records)],
          );
          result = reply({ revision: rev + 1 });
        }
      } else throw new Problem(404, "Unknown route.");
    }
    await db.query("COMMIT");
    return result;
  } catch (err) {
    await db.query("ROLLBACK");
    throw err;
  } finally {
    db.release();
  }
}
export default async function ledger(req: Request) {
  try {
    return await handle(req);
  } catch (err) {
    if (err instanceof Problem)
      return reply({ error: err.message }, err.status);
    console.error(
      "ledger service failed",
      err?.name,
      err?.code,
      String(err?.stack).split("\n").slice(1, 4).join(" "),
    );
    if (/^(Invalid Realtime|Live-query|Invalid raw SQL)/.test(err?.message))
      console.error(err.message);
    return reply(
      {
        error:
          "Hosted storage unavailable. Your device keeps its local records.",
      },
      503,
    );
  }
}
