import { create } from "zustand";
import { persist } from "zustand/middleware";
import { PioneerUser } from "../types/domain";

interface AuthState {
  token: string | null;
  user: PioneerUser | null;
  setSession: (token: string, user: PioneerUser) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      setSession: (token, user) => set({ token, user }),
      clearSession: () => set({ token: null, user: null }),
    }),
    {
      name: "pidrop-auth-storage",
    }
  )
);
