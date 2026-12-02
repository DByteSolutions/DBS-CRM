import { Response } from 'express';

interface SseClient {
  id: string;
  employeeId: string;
  res: Response;
}

// In-memory SSE client registry keyed by employeeId
const clientsByEmployee = new Map<string, Set<SseClient>>();

// Active typing indicators: conversationId -> Map<employeeId, { employeeName, expiresAt }>
const typingByConversation = new Map<
  string,
  Map<string, { employeeName: string; timer: NodeJS.Timeout }>
>();

export function registerChatSseClient(employeeId: string, clientId: string, res: Response): () => void {
  const client: SseClient = { id: clientId, employeeId, res };
  let set = clientsByEmployee.get(employeeId);
  if (!set) {
    set = new Set();
    clientsByEmployee.set(employeeId, set);
  }
  const wasOffline = set.size === 0;
  set.add(client);

  if (wasOffline) {
    broadcastPresenceUpdate(employeeId, 'online');
  }

  // Keepalive comment every 20s so Render/Cloudflare/Vercel proxies do not drop SSE
  const keepaliveTimer = setInterval(() => {
    try {
      res.write(': keepalive\n\n');
    } catch {
      clearInterval(keepaliveTimer);
    }
  }, 20_000);

  return () => {
    clearInterval(keepaliveTimer);
    const existing = clientsByEmployee.get(employeeId);
    if (!existing) return;
    existing.delete(client);
    if (existing.size === 0) {
      clientsByEmployee.delete(employeeId);
      broadcastPresenceUpdate(employeeId, 'offline');
    }
  };
}

export function isEmployeeOnline(employeeId: string): boolean {
  const set = clientsByEmployee.get(employeeId);
  return Boolean(set && set.size > 0);
}

export function getOnlineEmployeeIds(): string[] {
  return Array.from(clientsByEmployee.keys());
}

export function emitToEmployee(employeeId: string, event: string, payload: unknown): void {
  const set = clientsByEmployee.get(employeeId);
  if (!set || set.size === 0) return;
  const serialized = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of set) {
    try {
      client.res.write(serialized);
    } catch {
      // Closed socket will be cleaned up on 'close' event
    }
  }
}

export function emitToEmployees(employeeIds: string[], event: string, payload: unknown): void {
  const unique = new Set(employeeIds);
  for (const empId of unique) {
    emitToEmployee(empId, event, payload);
  }
}

function broadcastPresenceUpdate(employeeId: string, status: 'online' | 'offline') {
  const serialized = `event: presence_update\ndata: ${JSON.stringify({ employeeId, status })}\n\n`;
  for (const set of clientsByEmployee.values()) {
    for (const client of set) {
      try {
        client.res.write(serialized);
      } catch {
        // ignore
      }
    }
  }
}

export function setTypingIndicator(
  conversationId: string,
  employeeId: string,
  employeeName: string,
  isTyping: boolean,
  participantEmployeeIds: string[]
) {
  let convMap = typingByConversation.get(conversationId);
  if (!convMap) {
    convMap = new Map();
    typingByConversation.set(conversationId, convMap);
  }

  const prev = convMap.get(employeeId);
  if (prev) {
    clearTimeout(prev.timer);
    convMap.delete(employeeId);
  }

  const recipients = participantEmployeeIds.filter((id) => id !== employeeId);

  if (isTyping) {
    const timer = setTimeout(() => {
      convMap?.delete(employeeId);
      emitToEmployees(recipients, 'typing_stop', { conversationId, employeeId });
    }, 5000);
    convMap.set(employeeId, { employeeName, timer });
    emitToEmployees(recipients, 'typing_start', { conversationId, employeeId, employeeName });
  } else {
    emitToEmployees(recipients, 'typing_stop', { conversationId, employeeId });
  }
}
