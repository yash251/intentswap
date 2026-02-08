import { addSSEClient, removeSSEClient } from "@/lib/sse-manager";

export const dynamic = "force-dynamic";

export async function GET() {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      addSSEClient(controller);

      // Send initial connected event
      controller.enqueue(
        encoder.encode(`event: connected\ndata: {"status":"connected"}\n\n`)
      );

      // Keep-alive every 15 seconds
      const keepalive = setInterval(() => {
        try {
          controller.enqueue(
            encoder.encode(`event: keepalive\ndata: {"ts":${Date.now()}}\n\n`)
          );
        } catch {
          clearInterval(keepalive);
          removeSSEClient(controller);
        }
      }, 15_000);

      // Cleanup when the stream is cancelled
      const originalCancel = controller.close.bind(controller);
      controller.close = () => {
        clearInterval(keepalive);
        removeSSEClient(controller);
        return originalCancel();
      };
    },
    cancel(controller) {
      removeSSEClient(controller as unknown as ReadableStreamDefaultController<Uint8Array>);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
