import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { EnquiryDTO, ListingDTO, ListingMapDTO, ListingSearchQuery, Paginated } from "@/contracts";
import { api } from "./api";
import { useSession } from "./session";

/** A search card: the listing plus the ratings the search endpoint adds. */
export type ListingCard = ListingDTO & { homeRating?: { average: number | null; count: number } };

const PAGE_SIZE = 20;

function toQuery(f: ListingSearchQuery) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) {
    if (v === undefined || v === null || v === "" || v === false) continue;
    qs.set(k, Array.isArray(v) ? v.join(",") : String(v));
  }
  return qs.toString();
}

/** Rent listings matching the filters, 20 at a time. */
export function useListingSearch(f: ListingSearchQuery) {
  const userId = useSession((s) => s.user?.id);
  return useInfiniteQuery({
    queryKey: ["listings", f, userId],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => api<Paginated<ListingCard>>(`/listings?${toQuery({ ...f, kind: "RENT", page: pageParam, pageSize: PAGE_SIZE })}`),
    getNextPageParam: (last) => (last.page * last.pageSize < last.total ? last.page + 1 : undefined),
  });
}

/** Map pins for the same filters (the list's page size and page are ignored by the server). */
export function useListingMap(f: ListingSearchQuery, enabled: boolean) {
  const userId = useSession((s) => s.user?.id);
  return useQuery({
    queryKey: ["listings-map", f, userId],
    queryFn: () => api<ListingMapDTO>(`/listings/map?${toQuery({ ...f, kind: "RENT" })}`),
    enabled,
    placeholderData: (prev) => prev,
  });
}

export function useListing(id?: string) {
  return useQuery({ queryKey: ["listing", id], queryFn: () => api<ListingDTO>(`/listings/${id}`), enabled: !!id });
}

/** Enquiries I've sent, to mark listings I already asked about. */
export function useSentEnquiries() {
  const userId = useSession((s) => s.user?.id);
  return useQuery({ queryKey: ["enquiries", "sent", userId], queryFn: () => api<{ items: EnquiryDTO[] }>("/enquiries/sent"), enabled: !!userId });
}

export type EnquiryInput = {
  message: string;
  phone?: string;
  moveInDate?: string;
  shareScore: boolean;
  offerKind?: "HIGHER_DEPOSIT" | "GUARANTOR";
  offerNote?: string;
};

export function useSendEnquiry(listingId: string, onDone: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: EnquiryInput) => api<EnquiryDTO>(`/listings/${listingId}/enquiries`, { method: "POST", json: body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["enquiries"] });
      onDone();
    },
  });
}

/** "Fri 1 Feb 2027" style date for listing facts. */
export function longDate(s: string) {
  const d = s.length === 10 ? new Date(`${s}T00:00:00Z`) : new Date(s);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function listedAgo(iso: string | null) {
  if (!iso) return "";
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return days <= 0 ? "Listed today" : days === 1 ? "Listed yesterday" : days < 30 ? `Listed ${days} days ago` : `Listed ${Math.floor(days / 30)} mo ago`;
}

/** "26.5k" for chips. */
export const compactRupees = (paise: number) => `₹${paise >= 10_000_000 ? `${paise / 10_000_000}L` : `${Math.round(paise / 100_000)}k`}`;
