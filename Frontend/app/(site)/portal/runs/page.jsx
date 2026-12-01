import Link from "next/link";
import { History } from "lucide-react";
import { Badge, ButtonLink, EmptyState } from "@/components/ui";
import { Notice } from "@/components/portal/Notice";
import { Output } from "@/components/portal/RunForm";
import { customerApi, getMyRuns } from "@/lib/portal";

export const metadata = { title: "Run history" };

const STATUS = { succeeded: ["Done", "success"], failed: ["Failed", "warning"], denied: ["Refused", "warning"], queued: ["Working", "violet"], running: ["Running", "violet"] };
const DENIED = { none: "not bought", locked: "access locked", expired: "access expired", revoked: "access removed", scheduled: "not started yet" };

function when(value) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

export default async function RunsPage({ searchParams }) {
  const params = await searchParams;
  const selectedId = typeof params?.id === "string" && /^[a-f0-9]{24}$/.test(params.id) ? params.id : null;
  const [{ data, status }, selected] = await Promise.all([getMyRuns(), selectedId ? customerApi(`/me/runs/${selectedId}`) : Promise.resolve(null)]);
  const runs = data ?? [];

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white sm:text-3xl">Run history</h1>
      <p className="mt-2 text-[0.92rem] text-[#9aa8bd]">Your last 50 agent runs.</p>

      {selected?.data ? (
        <section className="card mt-6 p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold text-white">
              {selected.data.agentSlug} · {when(selected.data.createdAt)}
            </h2>
            <Link href="/portal/runs" className="text-[0.8rem] text-[#9aa8bd] hover:text-white">
              Close
            </Link>
          </div>
          <div className="mt-4">{selected.data.status === "succeeded" ? <Output output={selected.data.output} /> : <Notice tone="warning">This run has no result{selected.data.status === "queued" ? " yet. Check back soon." : "."}</Notice>}</div>
        </section>
      ) : null}

      {status !== 200 ? <Notice tone="error" className="mt-6">Your runs could not be loaded right now.</Notice> : null}
      {status === 200 && runs.length === 0 ? <EmptyState className="mt-6" icon={History} title="No runs yet" body="Every time you run an agent, the result is saved here so you can open it again later." action={<ButtonLink href="/portal" variant="secondary">Go to My agents</ButtonLink>} /> : null}

      {runs.length > 0 ? (
        <div className="card mt-6 overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left text-[0.86rem]">
            <thead className="border-b border-white/[0.07] text-[0.74rem] uppercase tracking-wide text-[#7d8ca3]">
              <tr>
                <th className="px-4 py-3 font-semibold">When</th>
                <th className="px-4 py-3 font-semibold">Agent</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Time</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => {
                const [label, tone] = STATUS[run.status] ?? [run.status, "muted"];
                return (
                  <tr key={run._id} className="border-b border-white/[0.05] last:border-0">
                    <td className="px-4 py-3 text-[#cbd5e1]">{when(run.createdAt)}</td>
                    <td className="px-4 py-3 text-[#cbd5e1]">{run.agentSlug}</td>
                    <td className="px-4 py-3">
                      <Badge tone={tone}>{label}</Badge>
                      {run.status === "denied" && DENIED[run.error] ? <span className="ml-2 text-[0.76rem] text-[#93a1b5]">{DENIED[run.error]}</span> : null}
                    </td>
                    <td className="px-4 py-3 text-[#93a1b5]">{run.durationMs ? `${(run.durationMs / 1000).toFixed(1)} s` : "—"}</td>
                    <td className="px-4 py-3 text-right">
                      {run.status === "succeeded" ? (
                        <Link href={`/portal/runs?id=${run._id}`} className="text-[0.8rem] font-semibold text-[#c2b4ff] hover:text-white">
                          View result
                        </Link>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
