"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";
import { useApi } from "@/lib/api";
import { en, formatDate } from "@/lib/format";
import { Empty, ErrorAlert, PageHeader, Skeleton, StatusBadge } from "@/components/ui";

export default function PagesPage() {
  const { data, error, loading, reload } = useApi("/pages");
  return (
    <>
      <PageHeader title="Pages & homepage" description="Page titles, intros and SEO. The homepage is built from sections you can add, reorder, hide and publish." />
      <ErrorAlert error={error} onRetry={reload} />
      {loading && !data ? <Skeleton /> : null}
      {data && data.length === 0 ? <Empty title="No pages" body="Run the seed script to create the standard pages." /> : null}
      {data && data.length > 0 ? (
        <div className="overflow-x-auto rounded-box border border-base-content/10 bg-base-100">
          <table className="admin-table table table-sm">
            <thead>
              <tr>
                <th>Page</th>
                <th>Address</th>
                <th>Status</th>
                <th>Updated</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.map((page) => (
                <tr key={page._id}>
                  <td className="font-medium text-white">{en(page.title) || page.slug}</td>
                  <td className="font-mono text-xs">{page.slug === "home" ? "/" : `/${page.slug}`}</td>
                  <td>
                    <StatusBadge value={page.status} />
                  </td>
                  <td className="text-xs">{formatDate(page.updatedAt, true)}</td>
                  <td className="text-right">
                    <Link className="btn btn-xs" href={`/pages/${page._id}`}>
                      <Pencil size={12} aria-hidden /> {page.slug === "home" ? "Edit homepage" : "Edit"}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </>
  );
}
