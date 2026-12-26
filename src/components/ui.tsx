import { LinearGradient } from "expo-linear-gradient";
import type { LucideIcon } from "lucide-react-native";
import { Eye, EyeOff } from "lucide-react-native";
import { forwardRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View, type PressableProps, type TextInputInstance, type TextInputProps, type ViewProps } from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import { usePalette } from "@/theme/colors";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** Page background with safe-area padding. Tab screens skip the bottom edge (the tab bar handles it). */
export function Screen({ children, edges = ["top"], className }: { children: ReactNode; edges?: Edge[]; className?: string }) {
  return (
    <SafeAreaView edges={edges} className={cx("flex-1 bg-bg", className)}>
      {children}
    </SafeAreaView>
  );
}

/** flush: no inner padding (lists and photo cards), since a later p-0 doesn't reliably beat p-4 in NativeWind. */
export function Card({ className, flush, ...props }: ViewProps & { className?: string; flush?: boolean }) {
  return <View className={cx("rounded-card border border-border bg-card shadow-sm shadow-navy/5", !flush && "p-4", className)} {...props} />;
}

export function H1({ children, className }: { children: ReactNode; className?: string }) {
  return <Text className={cx("font-jk-800 text-[30px] tracking-tight text-fg", className)}>{children}</Text>;
}

export function Muted({ children, className }: { children: ReactNode; className?: string }) {
  return <Text className={cx("font-jk-500 text-[15px] text-muted", className)}>{children}</Text>;
}

type ButtonProps = Omit<PressableProps, "children"> & {
  title: string;
  variant?: "primary" | "secondary";
  icon?: LucideIcon;
  loading?: boolean;
  className?: string;
};

/** Primary: violet gradient pill like the designs. Secondary: card-coloured with a border. */
export function Button({ title, variant = "primary", icon: Icon, loading, disabled, className, ...props }: ButtonProps) {
  const p = usePalette();
  const off = disabled || loading;
  const content = (
    <View className="h-14 flex-row items-center justify-center gap-2.5 px-5">
      {loading ? (
        <ActivityIndicator color={variant === "primary" ? "#fff" : p.fg} />
      ) : (
        <>
          {Icon ? <Icon size={20} color={variant === "primary" ? "#fff" : p.fg} /> : null}
          <Text className={cx("font-jk-700 text-[16px]", variant === "primary" ? "text-white" : "text-fg")}>{title}</Text>
        </>
      )}
    </View>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      className={cx("overflow-hidden rounded-2xl active:opacity-85", off && "opacity-60", className)}
      {...props}
    >
      {variant === "primary" ? (
        <LinearGradient colors={[p.primary, p.primary2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
          {content}
        </LinearGradient>
      ) : (
        <View className="rounded-2xl border border-border bg-card">{content}</View>
      )}
    </Pressable>
  );
}

type FieldProps = TextInputProps & { label: string; icon?: LucideIcon; error?: string; password?: boolean };

export const TextField = forwardRef<TextInputInstance, FieldProps>(function TextField({ label, icon: Icon, error, password, ...props }, ref) {
  const p = usePalette();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  return (
    <View className="gap-2">
      <Text className="font-jk-700 text-[14px] text-fg">{label}</Text>
      <View
        className={cx(
          "h-14 flex-row items-center gap-3 rounded-field border bg-card px-4",
          error ? "border-bad" : focused ? "border-primary" : "border-input",
        )}
      >
        {Icon ? <Icon size={20} color={focused ? p.primary : p.muted} /> : null}
        <TextInput
          ref={ref}
          className="h-full flex-1 font-jk-500 text-[16px] text-fg"
          placeholderTextColor={p.muted}
          secureTextEntry={password && hidden}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          {...props}
        />
        {password ? (
          <Pressable hitSlop={10} accessibilityLabel={hidden ? "Show password" : "Hide password"} onPress={() => setHidden((h) => !h)}>
            {hidden ? <Eye size={20} color={p.muted} /> : <EyeOff size={20} color={p.muted} />}
          </Pressable>
        ) : null}
      </View>
      {error ? <Text className="font-jk-600 text-[13px] text-bad">{error}</Text> : null}
    </View>
  );
});

/** Square card-coloured icon button (back, notifications). */
export function IconButton({ icon: Icon, label, onPress, dot }: { icon: LucideIcon; label: string; onPress?: () => void; dot?: boolean }) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="h-11 w-11 items-center justify-center rounded-xl border border-border bg-card active:opacity-80"
    >
      <Icon size={20} color={p.fg} />
      {dot ? <View className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full border-2 border-card bg-[#f43f5e]" /> : null}
    </Pressable>
  );
}

export function Banner({ tone = "info", children }: { tone?: "info" | "bad"; children: ReactNode }) {
  return (
    <View className={cx("rounded-2xl px-4 py-3", tone === "bad" ? "bg-bad-bg" : "bg-info-bg")}>
      <Text className={cx("font-jk-600 text-[14px]", tone === "bad" ? "text-bad" : "text-info")}>{children}</Text>
    </View>
  );
}
