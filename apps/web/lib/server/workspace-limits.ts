import { atomic, get, put } from "./workspace-db";

export function limitWorkspaceActions(sessionKey: string, scope: string, limit: number) {
  atomic(() => {
    const id = `${scope}:${sessionKey}`;
    const now = Date.now();
    const previous = get<{ count: number; until: number }>("limits", id);
    const record = previous && previous.until > now ? previous : { count: 0, until: now + 60000 };
    if (record.count >= limit) throw new Error("Too many requests. Please wait a minute and try again.");
    put("limits", id, { ...record, count: record.count + 1 });
  });
}
