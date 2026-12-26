import { create } from "zustand";
import type { UserDTO } from "@/contracts";

type Status = "loading" | "signedOut" | "signedIn";

interface SessionState {
  status: Status;
  user: UserDTO | null;
  accessToken: string | null;
  setSignedIn: (accessToken: string, user: UserDTO) => void;
  setSignedOut: () => void;
}

/** Who is signed in. The access token lives only in memory; the refresh token is in SecureStore. */
export const useSession = create<SessionState>((set) => ({
  status: "loading",
  user: null,
  accessToken: null,
  setSignedIn: (accessToken, user) => set({ status: "signedIn", accessToken, user }),
  setSignedOut: () => set({ status: "signedOut", accessToken: null, user: null }),
}));
