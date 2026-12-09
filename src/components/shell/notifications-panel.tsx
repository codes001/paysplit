"use client";

import { Dialog } from "radix-ui";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { BellOff, CheckCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingRegion, Skeleton } from "@/components/ui/feedback";
import { notifications } from "@/lib/api/endpoints";
import { cn } from "@/lib/cn";
import { formatRelative } from "@/lib/dates";

/**
 * Notifications aren't designed in Figma — this is a right-hand drawer that
 * reuses the Transaction Details drawer pattern from the Transactions flow.
 */
export function NotificationsPanel({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const qc = useQueryClient();
  const query = useInfiniteQuery({
    queryKey: ["notifications", "feed"],
    queryFn: ({ pageParam }) => notifications.list({ page: pageParam, limit: 15 }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.limit < last.total ? last.page + 1 : undefined),
    enabled: open,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["notifications"] });
  const readOne = useMutation({ mutationFn: (id: string) => notifications.read(id), onSuccess: invalidate });
  const readAll = useMutation({ mutationFn: () => notifications.readAll(), onSuccess: invalidate });

  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const unread = query.data?.pages[0]?.unreadCount ?? 0;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[420px] flex-col bg-white shadow-[var(--shadow-xl)] focus:outline-none">
          <header className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
            <Dialog.Title className="font-medium text-ink">Notifications</Dialog.Title>
            <div className="flex items-center gap-1">
              {unread > 0 && (
                <Button variant="ghost" size="sm" onClick={() => readAll.mutate()} loading={readAll.isPending}>
                  <CheckCheck className="size-4" aria-hidden /> Mark all read
                </Button>
              )}
              <Dialog.Close className="grid size-10 place-items-center rounded-lg hover:bg-gray-50 pop" aria-label="Close notifications">
                <X className="size-5" aria-hidden />
              </Dialog.Close>
            </div>
          </header>
          <Dialog.Description className="sr-only">Your recent account and transaction notifications</Dialog.Description>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {query.isPending ? (
              <LoadingRegion label="Loading notifications" className="space-y-3 p-5">
                {Array.from({ length: 5 }, (_, i) => (
                  <Skeleton key={i} className="h-16" />
                ))}
              </LoadingRegion>
            ) : query.isError ? (
              <ErrorState error={query.error} onRetry={() => query.refetch()} />
            ) : items.length === 0 ? (
              <EmptyState icon={<BellOff className="size-8" />} title="You're all caught up" description="We'll let you know when salary arrives, splits run or a transfer needs attention." />
            ) : (
              <ul className="divide-y divide-gray-100">
                {items.map((n) => (
                  <li key={n.id}>
                    <button
                      className={cn("flex w-full gap-3 px-5 py-4 text-left hover:bg-gray-50", !n.read && "bg-brand-50/60")}
                      onClick={() => !n.read && readOne.mutate(n.id)}
                      aria-label={`${n.read ? "" : "Unread: "}${n.title}`}
                    >
                      <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-brand-600")} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-ink">{n.title}</span>
                        {(n.body ?? n.message) && <span className="mt-0.5 block text-sm text-muted">{n.body ?? n.message}</span>}
                        <time dateTime={n.createdAt} className="mt-1 block text-xs text-gray-600">
                          {formatRelative(n.createdAt)}
                        </time>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {query.hasNextPage && (
              <div className="p-4">
                <Button variant="secondary" className="w-full" onClick={() => query.fetchNextPage()} loading={query.isFetchingNextPage}>
                  Load more
                </Button>
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
