import { create } from "zustand";
import type { User } from "@/types";
import * as api from "@/services/api";

interface SessionState {
  ready: boolean;
  users: User[];
  currentUser: User | null;
  /** Connectivity flag used by the submit path. Always online in this build. */
  online: boolean;
  initSession: () => Promise<void>;
}

/** This build runs as a single Resident Advisor (no role switching). */
export const useSession = create<SessionState>((set) => ({
  ready: false,
  users: [],
  currentUser: null,
  online: true,

  initSession: async () => {
    await api.init();
    const users = await api.getUsers();
    set({
      users,
      currentUser: users.find((u) => u.role === "ra") ?? users[0] ?? null,
      ready: true,
    });
  },
}));
