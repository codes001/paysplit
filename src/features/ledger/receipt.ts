import type { Transaction } from "@/lib/api/types";
import { formatNaira } from "@/lib/money";
import { longDateTime, signedKobo, txnKind, txnName } from "./format";

const KIND_LABEL = { wallet: "Wallet", beneficiary: "Beneficiary", salary: "Salary credit" } as const;

/**
 * One-transaction receipt as a PDF, built in the browser (the API has no
 * single-receipt export). jsPDF is loaded only when someone downloads one.
 */
export async function downloadReceipt(t: Transaction) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a5" });
  const w = doc.internal.pageSize.getWidth();
  const amount = formatNaira(Math.abs(signedKobo(t))).replace("₦", "NGN ");
  const rows: [string, string][] = [
    ["Recipient / Destination", txnName(t)],
    ["Destination Type", KIND_LABEL[txnKind(t)]],
    ["Timestamp", longDateTime(t.createdAt)],
    ["Settlement Reference", t.reference ?? "—"],
    ["Status", t.status ? t.status[0].toUpperCase() + t.status.slice(1) : "—"],
    ...(t.providerReference ? ([["Provider Reference", t.providerReference]] as [string, string][]) : []),
    ...(t.failureReason ? ([["Reason", t.failureReason]] as [string, string][]) : []),
  ];

  doc.setFont("helvetica", "bold").setFontSize(16).text("PaySplit", 32, 44);
  doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(110).text("Transaction receipt", 32, 60);
  doc.setTextColor(30).setFontSize(11).text(t.type === "salary" ? "Amount received" : "Total Disbursed Amount", w / 2, 108, { align: "center" });
  doc.setFont("helvetica", "bold").setFontSize(26).text(amount, w / 2, 140, { align: "center" });
  doc.setDrawColor(225).line(32, 166, w - 32, 166);
  let y = 196;
  for (const [k, v] of rows) {
    doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(110).text(k, 32, y);
    doc.setTextColor(20).text(doc.splitTextToSize(v, w / 2 - 20), w - 32, y, { align: "right" });
    y += 28;
  }
  doc.setFontSize(8).setTextColor(140).text(`Generated ${longDateTime(new Date().toISOString())} (Lagos time)`, 32, doc.internal.pageSize.getHeight() - 28);
  doc.save(`paysplit-receipt-${t.reference ?? t.id}.pdf`);
}
