"use client";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { Lock } from "lucide-react";
import { setAttendanceAction } from "@/domains/labor/actions";
import { cn } from "@/lib/utils";

type Status = "present" | "half_day" | "absent" | "none";
const NEXT: Record<Status, Status> = { none: "present", present: "half_day", half_day: "absent", absent: "none" };
const LABEL: Record<Status, string> = { none: "—", present: "P", half_day: "½", absent: "F" };
const LONG: Record<Status, string> = { none: "sem registro", present: "presente", half_day: "meia diária", absent: "faltou" };

export function AttendanceCell({ projectId, workerId, workerName, date, dateLabel, status, paid, disabled }: {
  projectId: string; workerId: string; workerName: string; date: string; dateLabel: string; status: Status; paid: boolean; disabled: boolean;
}) {
  const [pending, start] = useTransition();
  const [current, setCurrent] = useOptimistic(status);
  const locked = paid || disabled;
  return (
    <button
      type="button"
      disabled={locked || pending}
      aria-label={`${workerName}, ${dateLabel}: ${LONG[current]}${paid ? " (paga)" : ""}.${locked ? "" : " Toque para mudar."}`}
      onClick={() =>
        start(async () => {
          const next = NEXT[current];
          setCurrent(next);
          const r = await setAttendanceAction(projectId, workerId, date, next);
          if (!r.ok) toast.error(r.error);
        })
      }
      className={cn(
        "relative inline-flex size-10 items-center justify-center rounded-md border text-sm font-semibold transition-colors",
        current === "present" && "border-transparent bg-primary text-primary-foreground",
        current === "half_day" && "border-transparent bg-accent-soft text-accent-foreground",
        current === "absent" && "border-transparent bg-danger-soft text-danger",
        current === "none" && "text-muted-foreground",
        !locked && "hover:ring-2 hover:ring-ring/40",
        pending && "opacity-60",
      )}
    >
      {LABEL[current]}
      {paid && <Lock className="absolute -right-1 -top-1 size-3 rounded-full bg-surface" aria-hidden />}
    </button>
  );
}
