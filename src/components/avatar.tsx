import { LinearGradient } from "expo-linear-gradient";
import { Text } from "react-native";

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  return (
    <LinearGradient
      colors={["#7c6bff", "#5eead4"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center" }}
    >
      <Text style={{ fontSize: size * 0.36 }} className="font-jk-800 text-white">
        {initials(name)}
      </Text>
    </LinearGradient>
  );
}
