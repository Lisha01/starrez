import { create } from "zustand";
import type { Role, User } from "@/types";
import * as api from "@/services/api";

interface SessionState {
  ready: boolean;
  users: User[];
  currentUser: User | null;
  /** Simulated connectivity. The dev toggle flips this to demo retry (PRD §5.8). */
  online: boolean;

  initSession: () => Promise<void>;
  setRole: (role: Role) => void;
  toggleOnline: () => void;
  resetDemo: () => Promise<void>;
}

/** Pick a representative user for a role (the demo switches between roles). */
function userForRole(users: User[], role: Role): User | undefined {
  return users.find((u) => u.role === role);
}

export const useSession = create<SessionState>((set, get) => ({
  ready: false,
  users: [],
  currentUser: null,
  online: true,

  initSession: async () => {
    await api.init();
    const users = await api.getUsers();
    set({
      users,
      currentUser: userForRole(users, "ra") ?? users[0] ?? null,
      ready: true,
    });
  },

  setRole: (role) => {
    const user = userForRole(get().users, role);
    if (user) set({ currentUser: user });
  },

  toggleOnline: () => set((s) => ({ online: !s.online })),

  resetDemo: async () => {
    await api.resetDemoData();
    const users = await api.getUsers();
    set({
      users,
      currentUser: userForRole(users, "ra") ?? users[0] ?? null,
      online: true,
    });
  },
}));
