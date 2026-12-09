"use client";

import { CircleCheck, TriangleAlert } from "lucide-react";
import { useState, type ReactNode } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FancyModal } from "@/components/ui/fancy-modal";
import * as api from "@/lib/api/endpoints";
import { formatNaira } from "@/lib/money";
import { useSafeMutation } from "@/lib/use-safe-mutation";
import { normaliseRun, type RunResult } from "./data";

/**
 * "Run Split Now" (not in Figma): confirm, run the split on the current salary
 * balance, then show what moved and which rules were skipped and why.
 */
export function RunNow({
  trigger,
  onDone,
}: {
  trigger: (open: () => void) => ReactNode;
  onDone: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const run = useSafeMutation((_: void, key) => api.splitRuns.runNow(key), {
    onSuccess: (res) => {
      setConfirm(false);
      setResult(normaliseRun(res));
      onDone();
    },
  });

  return (
    <>
      {trigger(() => setConfirm(true))}
      <ConfirmDialog
        open={confirm}
        onOpenChange={(o) => {
          setConfirm(o);
          if (!o) run.reset();
        }}
        title="Run your split now?"
        description="Your current salary account balance is split by your active rules, in priority order. Wallet moves happen straight away; bank transfers can take a few minutes."
        confirmLabel="Run split"
        busy={run.isPending}
        error={run.error}
        onConfirm={() => run.mutate()}
      />
      <FancyModal
        open={!!result}
        onOpenChange={(o) => !o && setResult(null)}
        title="Split complete"
        className="max-w-[560px]"
      >
        {result && (
          <div className="flex flex-col gap-5 px-6 pb-6">
            <div className="flex items-center justify-center gap-2">
              {result.skipped.length ? (
                <TriangleAlert className="size-5 text-[#b54708]" aria-hidden />
              ) : (
                <CircleCheck className="size-5 text-[#0f9523]" aria-hidden />
              )}
              <StatusBadge
                status={result.status}
                className="px-3 py-1 text-sm"
              />
            </div>
            <dl className="grid grid-cols-2 gap-4 rounded-[16px] bg-[#f9f9f9] p-4 text-center">
              <div>
                <dt className="text-sm text-muted">Allocated</dt>
                <dd className="text-xl font-semibold">
                  {result.allocated !== null
                    ? formatNaira(Math.round(result.allocated))
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted">Left in salary account</dt>
                <dd className="text-xl font-semibold text-[#0f9523]">
                  {result.remainder !== null
                    ? formatNaira(Math.round(result.remainder))
                    : "—"}
                </dd>
              </div>
            </dl>
            {result.skipped.length > 0 && (
              <div>
                <h3 className="text-base font-medium text-ink">
                  Skipped rules
                </h3>
                <ul className="mt-2 flex flex-col gap-2">
                  {result.skipped.map((s, i) => (
                    <li
                      key={i}
                      className="rounded-[12px] border border-[#fedf89] bg-[#fffaeb] px-4 py-3 text-sm"
                    >
                      <span className="font-medium">{s.name}</span>: {s.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <Button
              size="lg"
              className="font-normal"
              onClick={() => setResult(null)}
            >
              Done
            </Button>
          </div>
        )}
      </FancyModal>
    </>
  );
}
