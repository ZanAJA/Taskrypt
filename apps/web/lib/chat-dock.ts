export const CHAT_DOCK_EVENT = "taskrypt:open-chat";

export type ChatDockEventDetail = {
  threadId: string;
  opener?: HTMLElement | null;
};

export function openChatDock(threadId: string) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem("taskrypt-active-chat", threadId);
  } catch {
    // The chat still opens when browser storage is unavailable.
  }
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  window.dispatchEvent(new CustomEvent<ChatDockEventDetail>(CHAT_DOCK_EVENT, {
    detail: { threadId, opener },
  }));
}
