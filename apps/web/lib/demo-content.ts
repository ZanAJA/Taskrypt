export const demoPeople = {
  maya: { id: "demo-maya", name: "Maya Chen", role: "Product designer", avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=160&q=80" },
  alex: { id: "demo-alex", name: "Alex Rivera", role: "Protocol engineer", avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=160&q=80" },
  sam: { id: "demo-sam", name: "Sam Okafor", role: "Security reviewer", avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&q=80" },
} as const;

export const demoThreads = [
  { id: "demo-thread-maya", person: demoPeople.maya, preview: "I’ve shared the first interface direction.", updated: Date.now() - 12 * 60_000, unread: 2, status: "active" as const },
  { id: "demo-thread-alex", person: demoPeople.alex, preview: "The integration outline is ready for review.", updated: Date.now() - 60 * 60_000, unread: 0, status: "active" as const },
  { id: "demo-thread-sam", person: demoPeople.sam, preview: "Would you like an independent review of the scope?", updated: Date.now() - 3 * 60 * 60_000, unread: 1, status: "request" as const },
];

export const demoMessages: Record<string, { id: string; sender: "me" | string; text: string; created: number }[]> = {
  "demo-thread-maya": [
    { id: "demo-message-1", sender: "demo-maya", text: "Hi! I reviewed the brief and mapped the two main user journeys.", created: Date.now() - 50 * 60_000 },
    { id: "demo-message-2", sender: "me", text: "Great — please prioritize the posting flow and mobile states.", created: Date.now() - 34 * 60_000 },
    { id: "demo-message-3", sender: "demo-maya", text: "I’ve shared the first interface direction. Ready for your feedback when you are.", created: Date.now() - 12 * 60_000 },
  ],
  "demo-thread-alex": [
    { id: "demo-message-4", sender: "demo-alex", text: "The escrow integration outline is ready. I included failure and recovery states.", created: Date.now() - 64 * 60_000 },
    { id: "demo-message-5", sender: "me", text: "Perfect. Let’s review it against the acceptance criteria tomorrow.", created: Date.now() - 60 * 60_000 },
  ],
  "demo-thread-sam": [
    { id: "demo-message-6", sender: "demo-sam", text: "Would you like an independent review of the scope before the task opens?", created: Date.now() - 3 * 60 * 60_000 },
  ],
};

export const demoNotifications = [
  { id: "demo-notification-1", title: "New application received", text: "Maya applied to your product design task with a portfolio link and a two-week plan.", time: "5 min ago", taskId: "4" },
  { id: "demo-notification-2", title: "Delivery ready to review", text: "Alex submitted a new revision and included the repository and test notes.", time: "48 min ago", taskId: "2" },
  { id: "demo-notification-3", title: "Deadline approaching", text: "Your active security review reaches its delivery deadline tomorrow.", time: "2 hours ago", taskId: "3" },
];
