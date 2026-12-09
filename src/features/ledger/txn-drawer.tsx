"use client";

import { useQuery } from "@tanstack/react-query";
import { Share, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useState } from "react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/feedback";
import * as api from "@/lib/api/endpoints";
import type { Transaction } from "@/lib/api/types";
import { formatNaira } from "@/lib/money";
import { qk } from "@/lib/queries";
import { longDateTime, signedKobo, txnKind, txnName } from "./format";
import { downloadReceipt } from "./receipt";

const KIND_LABEL = { wallet: "Wallet", beneficiary: "Beneficiary", salary: "Salary credit" } as const;

/**
 * "Transaction Details" side drawer (design: modal-on-transactions).
 * Shows the row straight away, then fills in from `GET /transactions/{id}`.
 */
export function TransactionDrawer({ id, preview, onClose }: { id: string | null; preview?: Transaction | null; onClose: () => void }) {
  const detail = useQuery({ queryKey: qk.txn(id ?? ""), queryFn: () => api.transactions.get(id!), enabled: !!id });
  const t = (detail.data && typeof detail.data === "object" ? { ...preview, ...detail.data } : preview) as Transaction | undefined;
  const [busy, setBusy] = useState(false);

  return (
    <Dialog.Root open={!!id} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[480px] flex-col bg-white shadow-[-12px_0_40px_rgba(16,24,40,0.12)] focus:outline-none sm:inset-y-4 sm:right-4 sm:rounded-[20px]"
        >
          <div className="flex items-center justify-between px-6 py-5">
            <Dialog.Title className="text-xl text-[#101828]">Transaction Details</Dialog.Title>
            <Dialog.Close className="grid size-10 place-items-center rounded-lg text-[#5f6b7a] hover:bg-gray-50 pop" aria-label="Close">
              <X className="size-6" aria-hidden />
            </Dialog.Close>
          </div>
          <div className="flex-1 overflow-y-auto bg-[#f6f7f9] px-6 py-6">
            {!t ? (
              <Skeleton className="h-[320px] w-full" />
            ) : (
              <div className="bg-white">
                <div className="flex flex-col items-center gap-2 border-b border-[#e4e4e4] px-6 py-8 text-center">
                  <p className="text-base text-[#101828]">{txnKind(t) === "salary" ? "Amount Received" : "Total Disbursed Amount"}</p>
                  <p className="text-[40px] leading-tight font-semibold text-black">{formatNaira(Math.abs(signedKobo(t)))}</p>
                  <StatusBadge status={t.status} className="px-3 py-1 text-sm" />
                </div>
                <dl className="flex flex-col gap-6 border-b border-[#e4e4e4] px-6 py-8 text-base">
                  <Row k="Recipient / Destination" v={<span className="font-semibold">{txnName(t)}</span>} />
                  <Row k="Destination Type" v={<span className="font-semibold">{KIND_LABEL[txnKind(t)]}</span>} />
                  <Row k="Timestamp" v={longDateTime(t.createdAt)} />
                  <Row k="Settlement Reference" v={t.reference ? `Ref: ${t.reference}` : "—"} />
                  {t.fee ? <Row k="Fee" v={formatNaira(Math.round(t.fee))} /> : null}
                  {t.failureReason && <Row k="Reason" v={t.failureReason} />}
                </dl>
              </div>
            )}
          </div>
          <div className="flex justify-end border-t border-[#e4e4e4] px-6 py-5">
            <button
              type="button"
              disabled={!t || busy}
              onClick={async () => {
                if (!t) return;
                setBusy(true);
                try {
                  await downloadReceipt(t);
                } catch {
                  toast.error("We couldn't create the receipt. Try again.");
                } finally {
                  setBusy(false);
                }
              }}
              className="lift flex items-center gap-2 rounded-lg px-4 py-2.5 text-lg text-ink hover:bg-gray-50 disabled:opacity-50"
            >
              <Share className="size-5" aria-hidden /> {busy ? "Exporting…" : "Export"}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-[#7c7c7c]">{k}</dt>
      <dd className="text-right text-black">{v}</dd>
    </div>
  );
}
