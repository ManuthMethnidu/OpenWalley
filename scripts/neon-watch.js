import { createRealtimeClient } from "@neon/realtime/client";

// The browser receives a sealed query for this signed-in ledger's revision only.
export async function watchRevision(load, changed, failed, signal) {
  let subscription, client, timer;
  function stop() {
    clearTimeout(timer);
    client?.close();
  }
  signal.addEventListener("abort", stop, { once: true });
  async function renew() {
    if (signal.aborted) return;
    try {
      const { url, query } = await load();
      if (signal.aborted) return;
      if (subscription) await subscription.renew(query);
      else {
        client = createRealtimeClient({ url });
        subscription = client.subscribe(query);
        subscription.onChange(({ status, data }) => {
          if (status === "live" && data?.length) changed(data[0].revision);
          if (status === "error") {
            stop();
            failed();
          }
        });
      }
      timer = setTimeout(
        renew,
        Math.max(1000, query.expiresAt - Date.now() - 10000),
      );
    } catch {
      stop();
      if (!signal.aborted) failed();
    }
  }
  await renew();
}
