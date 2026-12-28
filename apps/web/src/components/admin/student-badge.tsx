import type { StudentStatus } from "@/lib/api";

import { Badge } from "./ui";

export const statusLabel: Record<StudentStatus, string> = {
  active: "Active",
  waiting: "Waiting for parent",
  blocked: "Blocked",
};

const tone = { active: "good", waiting: "warn", blocked: "bad" } as const;

export function StudentBadge({ status }: { status: StudentStatus }) {
  return <Badge tone={tone[status]}>{statusLabel[status]}</Badge>;
}
