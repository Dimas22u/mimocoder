/**
 * Minimal Server-Sent Events parser for fetch-based streaming responses.
 */
export interface SseEvent<T = unknown> {
  event: string;
  data: T;
}

export async function* parseSseStream<T = unknown>(
  response: Response,
): AsyncGenerator<SseEvent<T>> {
  if (!response.body) throw new Error("response has no body");
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let boundary = buffer.indexOf("\n\n");
    while (boundary !== -1) {
      const rawEvent = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);

      let eventName = "message";
      const dataLines: string[] = [];
      for (const line of rawEvent.split("\n")) {
        if (line.startsWith("event:")) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith("data:")) {
          dataLines.push(line.slice(5).trim());
        }
      }

      if (dataLines.length) {
        const raw = dataLines.join("\n");
        let parsed: unknown = raw;
        try {
          parsed = JSON.parse(raw);
        } catch {
          /* leave as string */
        }
        yield { event: eventName, data: parsed as T };
      }
      boundary = buffer.indexOf("\n\n");
    }
  }
}
