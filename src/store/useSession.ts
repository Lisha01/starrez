import { create } from "zustand";
import type { Role, User } from "@/types";
import * as api from "@/services/api";

interface SessionState {
  ready: boolean;
  users: User[];
  currentUser: User | null;
  /** Simulated connectivity. Offline → inspections queue; online → they sync. */
  online: boolean;

  initSession: () => Promise<void>;
  setRole: (role: Role) => void;
  setOnline: (online: boolean) => Promise<void>;
  resetDemo: () => Promise<void>;
}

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
    const users = await api.listUsers();
    set({
      users,
      currentUser: userForRole(users, "ra") ?? users[0] ?? null,
      ready: true,
    });
    // Sync anything already queued (e.g. from a prior offline session).
    if (get().online) void api.syncPending(true);
  },

  setRole: (role) => {
    const user = userForRole(get().users, role);
    if (user) set({ currentUser: user });
  },

  setOnline: async (online) => {
    set({ online });
    if (online) await api.syncPending(true);
  },

  resetDemo: async () => {
    await api.resetDemoData();
    const users = await api.listUsers();
    set({
      users,
      currentUser: userForRole(users, "ra") ?? users[0] ?? null,
      online: true,
    });
  },
}));
