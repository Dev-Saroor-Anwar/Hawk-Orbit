import type { PaymentStatus } from "@/lib/api";

import { Badge } from "./ui";

const labels: Record<PaymentStatus, string> = { paid: "Paid", refunded: "Refunded", failed: "Failed", created: "Not completed" };

const tones = { paid: "good", refunded: "warn", failed: "bad", created: "quiet" } as const;

export function PaymentBadge({ status }: { status: PaymentStatus }) {
  return <Badge tone={tones[status]}>{labels[status]}</Badge>;
}
