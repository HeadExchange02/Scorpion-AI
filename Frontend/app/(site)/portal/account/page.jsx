import { Receipt } from "lucide-react";
import { Badge, EmptyState } from "@/components/ui";
import { PasswordForm, ProfileForm } from "@/components/portal/AccountForms";
import { Notice } from "@/components/portal/Notice";
import { formatAmount, formatDate } from "@/lib/format";
import { getMe, getMyOrders } from "@/lib/portal";

export const metadata = { title: "Account & orders" };

const METHOD = { bkash: "bKash", binance_uid: "Binance", manual: "Manual", bank: "Bank", nagad: "Nagad", card: "Card", other: "Other" };

const ORDER_STATUS = { paid: ["Paid", "success"], pending: ["Waiting for confirmation", "warning"], cancelled: ["Cancelled", "muted"], failed: ["Failed", "warning"], refunded: ["Refunded", "muted"] };

export default async function AccountPage() {
  const [me, orders] = await Promise.all([getMe(), getMyOrders()]);
  const list = orders.data ?? [];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white sm:text-3xl">Account & orders</h1>
        <p className="mt-2 text-[0.92rem] text-[#9aa8bd]">Your details, password and payments.</p>
      </div>

      {me.data ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <ProfileForm me={me.data} />
          <PasswordForm />
        </div>
      ) : null}

      <section>
        <h2 className="text-lg font-semibold text-white">Orders</h2>
        {orders.status !== 200 ? <Notice tone="error" className="mt-4">Your orders could not be loaded right now.</Notice> : null}
        {orders.status === 200 && list.length === 0 ? <EmptyState className="mt-4" icon={Receipt} title="No orders yet" body="Payments for agents you buy appear here with their status." /> : null}
        {list.length > 0 ? (
          <div className="card mt-4 overflow-x-auto">
            <table className="w-full min-w-[42rem] text-left text-[0.86rem]">
              <thead className="border-b border-white/[0.07] text-[0.74rem] uppercase tracking-wide text-[#7d8ca3]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Agent</th>
                  <th className="px-4 py-3 font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Paid with</th>
                  <th className="px-4 py-3 font-semibold">Reference</th>
                </tr>
              </thead>
              <tbody>
                {list.map((order) => {
                  const [label, tone] = ORDER_STATUS[order.status] ?? [order.status, "muted"];
                  return (
                    <tr key={order.id} className="border-b border-white/[0.05] last:border-0">
                      <td className="px-4 py-3 text-[#cbd5e1]">{formatDate(order.createdAt)}</td>
                      <td className="px-4 py-3 text-[#cbd5e1]">{order.agent?.name ?? "—"}</td>
                      <td className="px-4 py-3 text-[#cbd5e1]">{formatAmount(order.amount)}</td>
                      <td className="px-4 py-3">
                        <Badge tone={tone}>{label}</Badge>
                      </td>
                      <td className="px-4 py-3 text-[#cbd5e1]">{METHOD[order.method] ?? order.method}</td>
                      <td className="px-4 py-3 font-mono text-[0.8rem] text-[#93a1b5]">{order.reference || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </div>
  );
}
