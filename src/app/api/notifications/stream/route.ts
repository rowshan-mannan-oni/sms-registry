import { subscribe } from "@/features/notifications/live";
import { apiHandler } from "@/lib/api";

const encoder = new TextEncoder();
const CHANGED = encoder.encode("event: changed\ndata:\n\n");
const KEEP_ALIVE = encoder.encode(": keep-alive\n\n");
/** Ask the browser to wait 5 s before reconnecting. */
const RETRY = encoder.encode("retry: 5000\n\n");

/**
 * GET /api/notifications/stream : server-sent events for the bell. Sends `changed` whenever
 * the signed-in user's notifications change (one arrives, or is read); never the content,
 * which the bell then fetches through the normal API. Closes after 5 minutes so the browser
 * reconnects and the session is checked again (a signed-out user gets 401 and stops).
 */
export const GET = apiHandler("SIGNED_IN", async (request, { session }) => {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  let closed = false;

  const send = (chunk: Uint8Array) => {
    if (closed) return;
    try {
      controller.enqueue(chunk);
    } catch {
      close(); // The browser has gone.
    }
  };
  const close = () => {
    if (closed) return;
    closed = true;
    unsubscribe();
    clearInterval(heartbeat);
    clearTimeout(expiry);
    try {
      controller.close();
    } catch {
      // Already closed or cancelled.
    }
  };

  // Before the response starts, so a database failure is an ordinary error response.
  const unsubscribe = await subscribe(session.userId, {
    changed: () => send(CHANGED),
    lost: close,
  });

  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
    },
    cancel: close,
  });
  // A comment line now and then keeps proxies from closing an idle connection.
  const heartbeat = setInterval(() => send(KEEP_ALIVE), 25_000);
  const expiry = setTimeout(close, 5 * 60_000);
  request.signal.addEventListener("abort", close);
  send(RETRY);

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
});
