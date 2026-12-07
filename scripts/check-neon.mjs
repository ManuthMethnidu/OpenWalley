// Exercises a disposable ledger through the app's same-origin routes.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { WebSocket } from "ws";
import { createRealtimeClient } from "@neon/realtime/client";

globalThis.WebSocket = WebSocket;
const origin = process.argv[2] || "http://localhost:8419";
const email = "ow-check-" + randomUUID() + "@example.invalid";
const password = randomUUID() + randomUUID();
let cookie, cleanupCookie, client;
async function post(route, body, session = cookie, expected = 200) {
  const res = await fetch(origin + "/api/" + route, {
    method: "POST",
    headers: {
      origin,
      "content-type": "application/json",
      ...(session ? { cookie: session } : {}),
    },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  assert.equal(res.status, expected, route + ": " + (json.error || res.status));
  return { json, cookie: res.headers.get("set-cookie")?.split(";")[0] };
}
function waitFor(sub, revision) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      off();
      reject(Error("Timed out waiting for revision " + revision));
    }, 20000);
    function check(s) {
      if (
        s.status === "error" ||
        (s.status === "live" && s.data?.[0]?.revision === revision)
      ) {
        clearTimeout(timer);
        off();
        if (s.status === "error")
          reject(Error(s.error?.message || "Realtime error"));
        else resolve();
      }
    }
    const off = sub.onChange(check);
    check(sub.getSnapshot());
  });
}
try {
  assert.equal((await fetch(origin + "/sync.html")).status, 200);
  assert.equal(
    (await (await fetch(origin + "/api/auth-options")).json()).realtime,
    true,
  );
  cookie = (await post("signup", { email, password })).cookie;
  assert.ok(cookie);
  cleanupCookie = cookie;
  const otherDevice = (await post("login", { email, password }, null)).cookie;
  assert.ok(otherDevice);
  console.log("PASS Neon Auth signup and second-device login through the app");
  const initial = (await post("pull", { email })).json;
  assert.deepEqual(initial, { revision: 0, records: [] });
  const { query, url } = (await post("watch", { email })).json;
  client = createRealtimeClient({ url });
  const sub = client.subscribe(query);
  await waitFor(sub, 0);
  const records = [
    {
      id: randomUUID(),
      title: "Integration expense",
      account: "Cash",
      category: "Food",
      cents: -250,
    },
  ];
  assert.equal(
    (await post("push", { email, revision: 0, records }, otherDevice)).json
      .revision,
    1,
  );
  await waitFor(sub, 1);
  console.log(
    "PASS Realtime received revision 0 then 1 after another session saved",
  );
  assert.deepEqual((await post("pull", { email })).json, {
    revision: 1,
    records,
  });
  await post("push", { email, revision: 0, records }, otherDevice, 409);
  await post("pull", { email: "different@example.invalid" }, otherDevice, 403);
  console.log(
    "PASS deployed Function and Postgres ledger round trip, stale-write and account guards",
  );
  await post("logout", {}, otherDevice);
  await post("pull", { email }, otherDevice, 401);
  console.log("PASS server-side session revocation");
} finally {
  client?.close();
  if (cleanupCookie) {
    await post("delete-account", { email }, cleanupCookie);
    await post("pull", { email }, cleanupCookie, 401);
    console.log("PASS disposable account deleted");
  }
}
