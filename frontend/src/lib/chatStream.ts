import { getChatStreamUrl } from './chatApi';

// Reuse the registered event handlers when the hosting platform ends an SSE stream.
// After repeated failures wait for a real recovery signal instead of retrying forever.
export function subscribeChat(attach: (source: EventSource) => void) {
  let source: EventSource | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  let disposed = false;

  const connect = () => {
    if (disposed) return;
    retry = undefined;
    const started = Date.now();
    if (typeof EventSource === 'undefined') return;
    let connection: EventSource;
    try {
      connection = new EventSource(getChatStreamUrl(), { withCredentials: true });
    } catch {
      // A browser policy can block EventSource. Keep manual and unread refresh usable.
      return;
    }
    source = connection;
    attach(connection);
    connection.addEventListener('error', () => {
      connection.close();
      if (disposed || source !== connection) return;
      source = undefined;
      if (Date.now() - started >= 30_000) failures = 0;
      if (failures < 6) {
        retry = setTimeout(connect, Math.min(30_000, 1000 * 2 ** failures++));
      }
    });
  };
  const resume = () => {
    if (!source && !retry && !document.hidden && navigator.onLine) {
      failures = 0;
      connect();
    }
  };
  connect();
  window.addEventListener('online', resume);
  document.addEventListener('visibilitychange', resume);
  return () => {
    disposed = true;
    clearTimeout(retry);
    source?.close();
    window.removeEventListener('online', resume);
    document.removeEventListener('visibilitychange', resume);
  };
}
