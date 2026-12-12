import { useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  BellOff,
  CheckCheck,
  Heart,
  MessageSquare,
  Package,
  ShieldAlert,
  Store,
  TrendingDown,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useNotifications } from "../lib/queries";
import { api, errorMessage } from "../lib/api";
import { toast } from "../store/toast";
import { relativeTime } from "../lib/format";
import { EmptyState } from "../components/ui/EmptyState";

const ICONS: Record<string, typeof Bell> = {
  order_received: Package,
  order_placed: Package,
  order_status: Package,
  order_cancelled: Package,
  review_received: MessageSquare,
  favorite: Heart,
  stock_low: TrendingDown,
  moderation: ShieldAlert,
  product_published: Store,
  system: Bell,
};

export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useNotifications();

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
    queryClient.invalidateQueries({ queryKey: ["notifications-unread"] });
  };

  const markAll = async () => {
    try {
      await api.post("/notifications/read-all/");
      refresh();
      toast.success("All notifications marked as read.");
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const markOne = async (id: number) => {
    try {
      await api.post(`/notifications/${id}/read/`);
      refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">In-app updates</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">Notifications</h1>
          <p className="mt-1 text-sm text-ink-500">
            Order events, reviews and marketplace updates for your identity.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="chip">{data?.unread_count ?? 0} unread</span>
          {data && data.unread_count > 0 ? (
            <button onClick={markAll} className="btn-secondary btn-sm">
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-6">
        {isLoading ? (
          <div className="space-y-2">{[0, 1, 2].map((index) => <div key={index} className="skeleton h-20" />)}</div>
        ) : data && data.results.length ? (
          <div className="space-y-2">
            {data.results.map((item) => {
              const Icon = ICONS[item.kind] || Bell;
              const content = (
                <div className={`card flex gap-3 p-4 transition hover:border-ink-200 ${item.is_read ? "" : "border-brand-100 bg-brand-50/30"}`}>
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${item.is_read ? "bg-ink-50 text-ink-400" : "bg-brand-100 text-brand-600"}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-bold text-ink-900">{item.title}</p>
                      {!item.is_read ? <span className="h-1.5 w-1.5 rounded-full bg-brand-500" /> : null}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-ink-500">{item.message}</p>
                    <p className="mt-1 text-[10px] text-ink-400">{item.kind_label} · {relativeTime(item.created_at)}</p>
                  </div>
                  {!item.is_read ? (
                    <button
                      onClick={(event) => {
                        event.preventDefault();
                        markOne(item.id);
                      }}
                      className="self-start rounded-full p-1.5 text-ink-300 hover:bg-white hover:text-ink-700"
                      aria-label="Mark as read"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              );
              return item.url ? (
                <Link key={item.id} to={item.url} onClick={() => !item.is_read && markOne(item.id)}>{content}</Link>
              ) : (
                <div key={item.id}>{content}</div>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={BellOff}
            title="No notifications yet"
            description="Publish a listing or place a simulated order and updates will appear here — for guests and registered accounts alike."
            actionLabel="Explore the marketplace"
            actionTo="/products"
          />
        )}
      </div>
    </div>
  );
}