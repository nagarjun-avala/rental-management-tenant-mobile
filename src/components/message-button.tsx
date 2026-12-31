import { MessageCircle } from "lucide-react-native";
import { View } from "react-native";
import { Banner, Button } from "@/components/ui";
import { useOpenConversation } from "@/lib/messages";

/** "Message owner" / "Message tenant": opens the conversation with that person. */
export function MessageButton({ userId, title }: { userId: string; title: string }) {
  const open = useOpenConversation();
  return (
    <View className="gap-2">
      <Button title={title} variant="secondary" icon={MessageCircle} loading={open.isPending} onPress={() => open.mutate(userId)} />
      {open.error ? <Banner tone="bad">{open.error.message}</Banner> : null}
    </View>
  );
}
