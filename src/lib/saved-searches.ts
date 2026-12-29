import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatINR, label, type ListingSearchQuery, type SavedSearchDTO } from "@/contracts";
import { api } from "./api";
import { useSession } from "./session";

/**
 * Saved searches (shared with the web app). With alerts on, the server notifies the tenant (bell, push, email) when a
 * newly published home matches the search.
 */
export function useSavedSearches() {
  const userId = useSession((s) => s.user?.id);
  return useQuery({ queryKey: ["saved-searches", userId], queryFn: () => api<{ items: SavedSearchDTO[] }>("/saved-searches"), enabled: !!userId });
}

export function useSaveSearch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; filters: ListingSearchQuery; alerts?: boolean }) => api<SavedSearchDTO>("/saved-searches", { method: "POST", json: body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["saved-searches"] }),
  });
}

export function useSetSearchAlerts() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, alerts }: { id: string; alerts: boolean }) => api<SavedSearchDTO>(`/saved-searches/${id}`, { method: "PATCH", json: { alerts } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["saved-searches"] }),
  });
}

export function useDeleteSavedSearch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/saved-searches/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["saved-searches"] }),
  });
}

/** One line describing a saved search's filters, e.g. "Rent · Bengaluru · up to ₹30,000 · 2+ BHK". */
export function describeFilters(raw: Record<string, unknown>): string {
  const f = raw as ListingSearchQuery;
  const list = (v: unknown) => (Array.isArray(v) ? v : typeof v === "string" ? v.split(",").filter(Boolean) : []) as string[];
  const parts: string[] = [f.kind === "SALE" ? "Buy" : "Rent"];
  if (f.q) parts.push(`"${f.q}"`);
  if (f.city) parts.push(String(f.city));
  if (f.locality) parts.push(String(f.locality));
  const min = f.minPrice != null ? Number(f.minPrice) : null;
  const max = f.maxPrice != null ? Number(f.maxPrice) : null;
  if (min && max) parts.push(`${formatINR(min)} to ${formatINR(max)}`);
  else if (max) parts.push(`up to ${formatINR(max)}`);
  else if (min) parts.push(`from ${formatINR(min)}`);
  if (f.minBedrooms) parts.push(`${f.minBedrooms}+ BHK`);
  const types = list(f.propertyTypes);
  if (types.length) parts.push(types.map((t) => label(t)).join(" or "));
  const furn = list(f.furnishing);
  if (furn.length) parts.push(furn.map((t) => label(t)).join(" or "));
  if (f.petsAllowed === true || f.petsAllowed === "true") parts.push("pets allowed");
  if (f.qualifies === true || f.qualifies === "true" || f.qualifyScore) parts.push("I qualify");
  if (f.minHomeRating) parts.push(`${f.minHomeRating}★+ home`);
  if (f.minOwnerRating) parts.push(`${f.minOwnerRating}★+ owner`);
  return parts.join(" · ");
}
