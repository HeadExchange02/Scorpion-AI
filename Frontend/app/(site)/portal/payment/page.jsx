import Link from "next/link";
import { CheckCircle2, CircleSlash, Clock3, XCircle } from "lucide-react";
import { ButtonLink } from "@/components/ui";

export const metadata = { title: "Payment" };

const PROVIDER = { bkash: { name: "bKash", account: "bKash account" }, binance: { name: "Binance Pay", account: "Binance account" } };
const results = ({ name, account }) => ({
  paid: { Icon: CheckCircle2, color: "text-[#6ee7b7]", title: "Payment received", body: "Thank you. Your agent is unlocked and ready to use." },
  cancelled: { Icon: CircleSlash, color: "text-[#fcd34d]", title: "Payment cancelled", body: "No money was taken. You can try again whenever you are ready." },
  pending: { Icon: Clock3, color: "text-[#c2b4ff]", title: "We are confirming your payment", body: `${name} has not confirmed this payment yet. If money was taken, your agent unlocks as soon as it is confirmed. Contact us if it does not appear within an hour.` },
  failed: { Icon: XCircle, color: "text-[#fca5a5]", title: "Payment not completed", body: `The payment did not go through. If money was taken from your ${account}, contact us with the time of payment and we will fix it.` },
});

export default async function PaymentResultPage({ searchParams }) {
  const params = await searchParams;
  const RESULTS = results(PROVIDER[params?.via] ?? PROVIDER.bkash);
  const result = RESULTS[params?.result] ?? RESULTS.failed;
  const slug = typeof params?.agent === "string" && /^[a-z0-9-]{1,120}$/.test(params.agent) ? params.agent : "";
  const { Icon } = result;

  return (
    <div className="card mx-auto max-w-lg p-7 text-center">
      <Icon size={40} className={`mx-auto ${result.color}`} aria-hidden />
      <h1 className="mt-4 text-2xl font-semibold text-white">{result.title}</h1>
      <p className="mt-3 text-[0.92rem] leading-relaxed text-[#9aa8bd]">{result.body}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {params?.result === "paid" && slug ? <ButtonLink href={`/portal/agents/${slug}`}>Open the agent</ButtonLink> : null}
        {params?.result !== "paid" && slug ? (
          <ButtonLink href={`/agents/${slug}`} variant="secondary">
            Back to the agent
          </ButtonLink>
        ) : null}
        <ButtonLink href="/portal" variant={params?.result === "paid" ? "secondary" : "primary"}>
          My agents
        </ButtonLink>
      </div>
      {params?.result !== "paid" ? (
        <p className="mt-5 text-[0.78rem] text-[#6f7d92]">
          Need help?{" "}
          <Link href="/contact" className="underline hover:text-white">
            Contact us
          </Link>
        </p>
      ) : null}
    </div>
  );
}
