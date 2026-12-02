"use client";

import { RotateCcw, XCircle } from "lucide-react";
import { useState, useTransition } from "react";

import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { toast } from "@/components/ui/sonner";
import { cancelMyOrder, requestOrderReturn } from "@/server/actions/checkout";

const actionButtonClass =
  "flex h-11 w-full items-center justify-center gap-2 rounded-lg border text-sm font-semibold transition-colors disabled:opacity-50";

/** Cancel (before it ships) and Return (after delivery) on the customer's order page. */
export function OrderActions({
  orderId,
  orderNumber,
  canCancel,
  canReturn,
}: {
  orderId: number;
  orderNumber: string;
  canCancel: boolean;
  canReturn: boolean;
}) {
  const [returnOpen, setReturnOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!canCancel && !canReturn) return null;

  async function handleCancel() {
    const result = await cancelMyOrder(orderId, orderNumber);
    if (!result.ok) {
      setError(result.error);
      throw new Error(result.error || "Failed to cancel order");
    }
    setError(null);
  }

  function submitReturn() {
    if (!reason.trim()) {
      toast.error("Tell us why you want to return it.");
      return;
    }
    startTransition(async () => {
      const result = await requestOrderReturn(orderId, orderNumber, reason);
      if (result.ok) {
        toast.success("Return request sent. We will get back to you.");
        setError(null);
        setReason("");
        setReturnOpen(false);
      } else {
        toast.error(result.error || "Could not send the return request.");
        setError(result.error);
      }
    });
  }

  return (
    <div className="space-y-3">
      {canCancel && (
        <ConfirmDeleteDialog
          title="Cancel this order?"
          itemName={`Order ${orderNumber}`}
          description="Your order will be cancelled and the carpets go back into stock. If you already paid online, contact us and we will arrange your refund."
          confirmText="Yes, cancel order"
          cancelText="Keep order"
          pendingText="Cancelling..."
          successMessage={`Order ${orderNumber} cancelled`}
          onConfirm={handleCancel}
          trigger={
            <button
              type="button"
              disabled={pending}
              className={`${actionButtonClass} border-[#f0c9c5] bg-white text-[#b3261e] hover:bg-[#fdf3f2]`}
            >
              <XCircle aria-hidden="true" className="size-4" />
              Cancel order
            </button>
          }
        />
      )}

      {canReturn && !returnOpen && (
        <button
          type="button"
          onClick={() => setReturnOpen(true)}
          className={`${actionButtonClass} border-[#ddd] bg-white text-[#111] hover:bg-[#f5f5f5]`}
        >
          <RotateCcw aria-hidden="true" className="size-4" />
          Return this order
        </button>
      )}

      {canReturn && returnOpen && (
        <div className="space-y-3 rounded-lg border border-[#e5dfd6] bg-[#faf7f2] p-4">
          <label className="block text-sm font-medium text-[#333]">
            Why do you want to return it?
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="For example: the colour is different from the photos"
              className="mt-1.5 w-full rounded-lg border border-[#ddd] bg-white p-3 text-[0.95rem] font-normal text-[#111] outline-none placeholder:text-[#aaa] focus:border-[#111]"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={submitReturn}
              className="h-10 flex-1 rounded-lg bg-[#111] text-sm font-semibold text-white transition-colors hover:bg-[#333] disabled:opacity-50"
            >
              {pending ? "Sending..." : "Send return request"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => setReturnOpen(false)}
              className="h-10 rounded-lg border border-[#ddd] bg-white px-4 text-sm font-medium text-[#555] hover:bg-[#f5f5f5]"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-[#b3261e]">
          {error}
        </p>
      )}
    </div>
  );
}
