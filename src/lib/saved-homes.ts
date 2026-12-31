import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SavedHomesDTO } from "@/contracts";
import { api } from "./api";
import { useSession } from "./session";

/** Saved homes (the heart on a listing), newest first. Shared with the web app through the server. */
export function useSavedHomes() {
  const userId = useSession((s) => s.user?.id);
  return useQuery({ queryKey: ["saved-homes", userId], queryFn: () => api<SavedHomesDTO>("/saved-homes"), enabled: !!userId });
}

/** The listing ids I've saved, to fill the hearts on search cards and the listing page. */
export function useSavedIds() {
  const q = useSavedHomes();
  return new Set((q.data?.items ?? []).map((i) => i.listing.id));
}

/**
 * Saves or unsaves a home. The heart flips at once; the list refetches after the server answers,
 * and flips back if the request fails.
 */
export function useToggleSaved() {
  const qc = useQueryClient();
  const userId = useSession((s) => s.user?.id);
  const key = ["saved-homes", userId];
  return useMutation({
    mutationFn: ({ listingId, save }: { listingId: string; save: boolean }) => api(`/saved-homes/${listingId}`, { method: save ? "PUT" : "DELETE" }),
    onMutate: async ({ listingId, save }) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<SavedHomesDTO>(key);
      if (before && !save) qc.setQueryData<SavedHomesDTO>(key, { items: before.items.filter((i) => i.listing.id !== listingId) });
      return { before, listingId, save };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.before) qc.setQueryData(key, ctx.before);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["saved-homes"] }),
  });
}
