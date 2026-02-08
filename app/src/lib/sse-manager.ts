import { SSEEvent } from "./types";

type SSEController = ReadableStreamDefaultController<Uint8Array>;

const controllers = new Set<SSEController>();

const encoder = new TextEncoder();

export function addSSEClient(controller: SSEController): void {
  controllers.add(controller);
}

export function removeSSEClient(controller: SSEController): void {
  controllers.delete(controller);
}

export function broadcast(event: SSEEvent): void {
  const payload = `event: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`;
  const encoded = encoder.encode(payload);
  const dead: SSEController[] = [];

  for (const ctrl of controllers) {
    try {
      ctrl.enqueue(encoded);
    } catch {
      dead.push(ctrl);
    }
  }

  for (const ctrl of dead) {
    controllers.delete(ctrl);
  }
}

export function getClientCount(): number {
  return controllers.size;
}
