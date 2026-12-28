import { hasWindow, isNativeCapacitor } from "./storage";

export const HOSTED_ORIGIN = "https://openwalley.mteck.tech";

export class HostedApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function hostedApi<T = any>(endpoint: string, body?: unknown): Promise<T> {
  if (!hasWindow()) throw new HostedApiError("Hosted API requires a browser context.", 0);
  const method = body === undefined ? "GET" : "POST";
  const path = `/api/${endpoint}`;
  const headers: Record<string, string> = body === undefined ? {} : { "Content-Type": "application/json" };
  let status = 0;
  let data: any = {};

  if (isNativeCapacitor()) {
    try {
      const cap = (window as any).Capacitor;
      const result = await cap.nativePromise("CapacitorHttp", "request", {
        url: HOSTED_ORIGIN + path,
        method,
        headers: { ...headers, Origin: HOSTED_ORIGIN },
        data: body,
        responseType: "json",
        connectTimeout: 25000,
        readTimeout: 45000,
      });
      status = result.status;
      data = result.data;
      if (typeof data === "string") {
        try {
          data = JSON.parse(data);
        } catch {}
      }
    } catch (err: any) {
      const text = String(err?.message || err || "");
      if (/timed?\s*out|timeout|socket/i.test(text)) {
        throw new HostedApiError("Request timed out. The hosted server may be waking up — try again.", 504);
      }
      throw new HostedApiError("Unable to reach the hosted server. Check your connection and try again.", 0);
    }
  } else {
    try {
      const opts: RequestInit = {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: "no-store",
      };
      if (typeof AbortSignal?.timeout === "function") opts.signal = AbortSignal.timeout(30000);
      const response = await fetch(path, opts);
      status = response.status;
      const text = await response.text();
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        data = {};
      }
    } catch (err: any) {
      if (err?.name === "TimeoutError" || err?.name === "AbortError") {
        throw new HostedApiError("Request timed out. The hosted server may be waking up — try again.", 504);
      }
      throw new HostedApiError("Unable to reach the hosted server. Check your connection and try again.", 0);
    }
  }

  if (status < 200 || status >= 300) {
    throw new HostedApiError(data?.error || "Hosted service unavailable.", status);
  }
  return data as T;
}

export function watchFromIphone(
  load: () => Promise<{ url: string; query: string }>,
  changed: (revision: number) => void,
  failed: () => void,
  signal: AbortSignal,
): void {
  const frame = document.createElement("iframe");
  frame.hidden = true;
  frame.title = "Ledger updates";
  frame.src = `${HOSTED_ORIGIN}/live-bridge.html`;
  const watchdog = setTimeout(failed, 20000);
  async function receive(event: MessageEvent) {
    if (event.origin !== HOSTED_ORIGIN || event.source !== frame.contentWindow) return;
    clearTimeout(watchdog);
    try {
      if (event.data?.type === "query") {
        const value = await load();
        if (!signal.aborted) frame.contentWindow?.postMessage({ type: "query", value }, HOSTED_ORIGIN);
      } else if (event.data?.type === "revision") {
        changed(event.data.revision);
      } else if (event.data?.type === "failed") {
        failed();
      }
    } catch {
      failed();
    }
  }
  window.addEventListener("message", receive);
  frame.onload = () => frame.contentWindow?.postMessage({ type: "start" }, HOSTED_ORIGIN);
  signal.addEventListener(
    "abort",
    () => {
      clearTimeout(watchdog);
      window.removeEventListener("message", receive);
      frame.remove();
    },
    { once: true },
  );
  document.body.append(frame);
}
