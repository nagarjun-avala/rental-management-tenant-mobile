import { Download, FileText, Info, ReceiptText } from "lucide-react-native";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import {
  fyLabel,
  formatINR,
  type LeaseDTO,
  type ReceiptDTO,
} from "@/contracts";
import { ComingSoon } from "@/components/coming-soon";
import { Skeleton } from "@/components/skeleton";
import { Button, Card } from "@/components/ui";
import { shortDate } from "@/lib/format";
import {
  currentFy,
  leaseFys,
  saveDocument,
  useReceipts,
} from "@/lib/statement";
import { usePalette } from "@/theme/colors";

/** Rent receipts by financial year for HRA: one PDF per paid month, or the whole year in one. */
export function Statement({ lease }: { lease: LeaseDTO }) {
  const p = usePalette();
  const fys = leaseFys(lease.startDate);
  const [fy, setFy] = useState(() => Math.min(currentFy(), fys[0]!));
  const [busy, setBusy] = useState<string | null>(null);
  const q = useReceipts(lease.id, fy);

  async function save(key: string, path: string, name: string) {
    setBusy(key);
    try {
      await saveDocument(path, name);
    } catch (e) {
      Alert.alert(
        "Couldn't download",
        e instanceof Error ? e.message : "Try again in a minute.",
      );
    } finally {
      setBusy(null);
    }
  }

  const r = q.data;
  const yearFile = `rent-statement-FY${fy}-${String((fy + 1) % 100).padStart(2, "0")}.pdf`;
  return (
    <>
      {fys.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="gap-2 pb-3"
        >
          {fys.map((y) => (
            <Pressable
              key={y}
              accessibilityRole="button"
              accessibilityState={{ selected: y === fy }}
              onPress={() => setFy(y)}
              className={`rounded-full border px-4 py-2 ${y === fy ? "border-fg bg-fg" : "border-border bg-card"}`}
            >
              <Text
                className={`font-jk-700 text-[13px] ${y === fy ? "text-bg" : "text-fg"}`}
              >
                {fyLabel(y)}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {q.isLoading ? (
        <Skeleton className="h-56 rounded-card" />
      ) : q.isError ? (
        <Text className="py-6 text-center font-jk-600 text-[14px] text-bad">
          {q.error.message}
        </Text>
      ) : !r?.items.length ? (
        <ComingSoon
          icon={ReceiptText}
          title={`No receipts for ${fyLabel(fy)}`}
          body="A receipt is ready once a month's rent is fully paid and confirmed by your owner."
        />
      ) : (
        <>
          <Card className="p-5">
            <Text className="font-jk-600 text-[13px] text-muted">
              Rent paid in {r.fyLabel}
            </Text>
            <Text className="mt-1 font-jk-800 text-[28px] tracking-tight text-fg">
              {formatINR(r.totalPaise)}
            </Text>
            <Text className="font-jk-500 text-[13px] text-muted">
              {r.items.length} {r.items.length === 1 ? "month" : "months"} ·{" "}
              {lease.property.title}
            </Text>
            <Button
              className="mt-4"
              icon={FileText}
              title="Download year statement"
              loading={busy === "year"}
              disabled={!!busy}
              onPress={() =>
                save(
                  "year",
                  `/receipts/annual.pdf?leaseId=${lease.id}&fy=${fy}`,
                  yearFile,
                )
              }
            />
            <Text className="mt-2 text-center font-jk-500 text-[12px] text-muted">
              For HRA, give this to your employer.
            </Text>
          </Card>

          {r.panRequired && !r.panAvailable ? (
            <View className="mt-3 flex-row gap-2 rounded-xl bg-warn-bg px-3 py-2.5">
              <Info size={16} color={p.warn} />
              <Text className="flex-1 font-jk-600 text-[13px] text-warn">
                {
                  "Your rent is over ₹1 lakh a year, so HRA needs your owner's PAN on the receipts. They haven't verified it yet: ask them to add it in the owner app."
                }
              </Text>
            </View>
          ) : null}

          <Text className="mb-3 ml-1 mt-7 font-jk-800 text-[17px] text-fg">
            Monthly receipts
          </Text>
          <Card className="px-4 py-1">
            {[...r.items].reverse().map((it, n) => (
              <ReceiptRow
                key={it.invoiceId}
                receipt={it}
                last={n === r.items.length - 1}
                busy={busy === it.invoiceId}
                onPress={
                  busy
                    ? undefined
                    : () =>
                        save(
                          it.invoiceId,
                          `/receipts/${it.invoiceId}.pdf`,
                          `rent-receipt-${it.periodStart.slice(0, 7)}.pdf`,
                        )
                }
              />
            ))}
          </Card>
        </>
      )}
    </>
  );
}

function ReceiptRow({
  receipt: it,
  last,
  busy,
  onPress,
}: {
  receipt: ReceiptDTO;
  last: boolean;
  busy: boolean;
  onPress?: () => void;
}) {
  const p = usePalette();
  const month = new Date(`${it.periodStart}T00:00:00Z`).toLocaleDateString(
    "en-IN",
    { month: "long", year: "numeric", timeZone: "UTC" },
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Download receipt for ${month}`}
      onPress={onPress}
      className={`flex-row items-center gap-4 py-3.5 ${last ? "" : "border-b border-border"}`}
    >
      <View className="h-11 w-11 items-center justify-center rounded-xl bg-good-bg">
        <ReceiptText size={20} color={p.good} />
      </View>
      <View className="flex-1">
        <Text className="font-jk-700 text-[15px] text-fg">{month}</Text>
        <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={1}>
          Paid {shortDate(it.paidAt)} · {it.no}
        </Text>
      </View>
      <Text className="font-jk-800 text-[15px] text-fg">
        {formatINR(it.amountPaise)}
      </Text>
      {busy ? (
        <ActivityIndicator size="small" color={p.primary} />
      ) : (
        <Download size={18} color={p.primary} />
      )}
    </Pressable>
  );
}
