import { Heart } from "lucide-react-native";
import { useState } from "react";
import { Pressable } from "react-native";
import { useSavedIds, useToggleSaved } from "@/lib/saved-homes";
import { useSession } from "@/lib/session";

const RED = "#e11d48";

/**
 * The heart on a listing. Card: a round white button over the photo. Header: the same size as IconButton.
 * Hidden when signed out. Shows the new state at once while the save is sent.
 */
export function HeartButton({ listingId, variant = "card" }: { listingId: string; variant?: "card" | "header" }) {
  const signedIn = useSession((s) => !!s.user);
  const saved = useSavedIds().has(listingId);
  const toggle = useToggleSaved();
  // While a save is in flight, show what was asked for (the list only learns of it after the refetch).
  const [pending, setPending] = useState<boolean | null>(null);
  if (!signedIn) return null;
  const on = toggle.isPending && pending !== null ? pending : saved;

  function press() {
    setPending(!on);
    toggle.mutate({ listingId, save: !on }, { onSettled: () => setPending(null) });
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={on ? "Remove from saved homes" : "Save this home"}
      accessibilityState={{ selected: on }}
      hitSlop={6}
      onPress={press}
      className={
        variant === "header"
          ? "h-11 w-11 items-center justify-center rounded-xl border border-border bg-card active:opacity-80"
          : "h-9 w-9 items-center justify-center rounded-full border border-transparent bg-white/90 active:opacity-80"
      }
    >
      <Heart size={variant === "header" ? 20 : 18} color={RED} fill={on ? RED : "transparent"} />
    </Pressable>
  );
}
