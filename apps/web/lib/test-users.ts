export const TEST_USERS = [
  {
    id: "test-user-maya",
    name: "Maya Chen",
    email: "maya@taskrypt.test",
    role: "Product lead",
    avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=160&q=80",
  },
  {
    id: "test-user-noah",
    name: "Noah Williams",
    email: "noah@taskrypt.test",
    role: "Independent builder",
    avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=160&q=80",
  },
] as const;

export type TestUserId = (typeof TEST_USERS)[number]["id"];
