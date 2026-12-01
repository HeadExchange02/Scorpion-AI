import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui";
import { Notice } from "@/components/portal/Notice";
import { RunForm } from "@/components/portal/RunForm";
import { STATE } from "@/components/portal/states";
import { formatDate, t } from "@/lib/format";
import { getMyAgents } from "@/lib/portal";

export const metadata = { title: "Run agent" };

export default async function RunAgentPage({ params }) {
  const { slug } = await params;
  const { data } = await getMyAgents();
  const item = (data ?? []).find((entry) => entry.agent.slug === slug);

  const back = (
    <Link href="/portal" className="inline-flex items-center gap-1.5 text-[0.82rem] text-[#9aa8bd] hover:text-white">
      <ArrowLeft size={14} aria-hidden /> My agents
    </Link>
  );

  if (!item) {
    return (
      <div className="space-y-5">
        {back}
        <Notice tone="warning">
          You do not have this agent.{" "}
          <Link href={`/agents/${encodeURIComponent(slug)}`} className="underline">
            See the agent page
          </Link>{" "}
          to buy it.
        </Notice>
      </div>
    );
  }

  const state = STATE[item.state] ?? { label: item.state, tone: "muted" };
  const canRun = item.state === "active" && item.agent.runnable;

  return (
    <div className="space-y-6">
      {back}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white sm:text-3xl">{item.agent.name}</h1>
          <p className="mt-1 text-[0.9rem] text-[#9aa8bd]">{t(item.agent.tagline)}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={state.tone}>{state.label}</Badge>
          {item.expiresAt ? <span className="text-[0.8rem] text-[#93a1b5]">until {formatDate(item.expiresAt)}</span> : null}
        </div>
      </div>
      {canRun ? (
        <RunForm slug={item.agent.slug} schema={item.agent.inputSchema} />
      ) : (
        <Notice tone="warning">
          {item.state === "active" ? "This agent is paused for maintenance. Please try again later." : "You cannot run this agent right now. Go back to My agents to see why."}
        </Notice>
      )}
    </div>
  );
}
