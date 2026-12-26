import { ScrollText } from "lucide-react-native";
import { Text, View } from "react-native";
import { formatINR, type StatementLineDTO } from "@/contracts";
import { ComingSoon } from "@/components/coming-soon";
import { Skeleton } from "@/components/skeleton";
import { Card } from "@/components/ui";
import { shortDate } from "@/lib/format";
import { LEDGER_KIND, useStatement } from "@/lib/statement";

/** Every charge and payment on the lease, newest first, with what was owed after each. */
export function Ledger({ leaseId }: { leaseId: string }) {
  const q = useStatement(leaseId);
  if (q.isLoading) return <Skeleton className="h-64 rounded-card" />;
  if (q.isError)
    return (
      <Text className="py-6 text-center font-jk-600 text-[14px] text-bad">
        {q.error.message}
      </Text>
    );
  const s = q.data!;
  const owed = s.balancePaise;
  return (
    <>
      <Card className="flex-row items-center justify-between">
        <View>
          <Text className="font-jk-600 text-[13px] text-muted">
            {owed > 0 ? "You owe" : owed < 0 ? "In credit" : "Balance"}
          </Text>
          <Text
            className={`mt-1 font-jk-800 text-[24px] ${owed > 0 ? "text-fg" : "text-good"}`}
          >
            {formatINR(Math.abs(owed))}
          </Text>
        </View>
        <Text className="max-w-[55%] text-right font-jk-500 text-[13px] text-muted">
          {owed > 0
            ? "Across all invoices so far. Payments count once your owner confirms them."
            : "Nothing due right now"}
        </Text>
      </Card>
      {s.lines.length ? (
        <Card className="mt-3 px-4 py-1">
          {s.lines.map((l, n) => (
            <LedgerRow key={l.id} line={l} last={n === s.lines.length - 1} />
          ))}
        </Card>
      ) : (
        <ComingSoon
          icon={ScrollText}
          title="Nothing yet"
          body="Invoices and payments on this lease show here as they happen."
        />
      )}
    </>
  );
}

function LedgerRow({
  line: l,
  last,
}: {
  line: StatementLineDTO;
  last: boolean;
}) {
  const charge = l.amountPaise > 0;
  const memo = l.memo.replace(/ · ref .*$/, "");
  return (
    <View
      className={`flex-row items-start gap-3 py-3 ${last ? "" : "border-b border-border"}`}
    >
      <View className="w-12 pt-0.5">
        <Text className="font-jk-700 text-[13px] text-fg">
          {shortDate(l.date)}
        </Text>
        <Text className="font-jk-500 text-[11px] text-muted">
          {new Date(l.date).getFullYear()}
        </Text>
      </View>
      <View className="flex-1">
        <Text className="font-jk-700 text-[14px] text-fg">
          {LEDGER_KIND[l.kind] ?? memo}
        </Text>
        {LEDGER_KIND[l.kind] ? (
          <Text
            className="font-jk-500 text-[12px] text-muted"
            numberOfLines={2}
          >
            {memo}
          </Text>
        ) : null}
      </View>
      <View className="items-end">
        <Text
          className={`font-jk-800 text-[14px] ${charge ? "text-fg" : "text-good"}`}
        >
          {charge ? "+" : "−"}
          {formatINR(Math.abs(l.amountPaise))}
        </Text>
        <Text className="font-jk-500 text-[12px] text-muted">
          Owed {formatINR(Math.max(0, l.balancePaise))}
        </Text>
      </View>
    </View>
  );
}
