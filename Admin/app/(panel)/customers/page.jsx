"use client";

import Link from "next/link";
import { useState } from "react";
import { Search } from "lucide-react";
import { useApi } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { Empty, ErrorAlert, PageHeader, Pagination, Skeleton, StatusBadge } from "@/components/ui";

export default function CustomersPage() {
  const [filters, setFilters] = useState({ q: "", page: 1 });
  const [query, setQuery] = useState("");
  const params = new URLSearchParams({ page: String(filters.page), limit: "25", ...(filters.q ? { q: filters.q } : {}) });
  const { data, error, loading, reload } = useApi(`/customers?${params}`, { select: (json) => json });

  return (
    <>
      <PageHeader title="Customers & access" description="Customer accounts and the agents each one can use. Open a customer to grant, lock, unlock or change the expiry of an agent." />
      <form
        className="mb-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setFilters({ q: query.trim(), page: 1 });
        }}
      >
        <label className="input input-sm w-72">
          <Search size={14} aria-hidden />
          <input type="search" placeholder="Email or name" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search customers" />
        </label>
        <button type="submit" className="btn btn-sm">
          Search
        </button>
      </form>
      <ErrorAlert error={error} onRetry={reload} />
      {loading && !data ? <Skeleton /> : null}
      {data && data.items.length === 0 ? <Empty title="No customers found" body={filters.q ? "Try another search." : "Customer accounts appear here once people sign up (customer portal, Phase 3)."} /> : null}
      {data && data.items.length > 0 ? (
        <div className="overflow-x-auto rounded-box border border-base-content/10 bg-base-100">
          <table className="admin-table table table-sm">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Company</th>
                <th>Status</th>
                <th>Joined</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.items.map((customer) => (
                <tr key={customer.id}>
                  <td>
                    <div className="font-medium text-white">{customer.name}</div>
                    <div className="text-xs text-base-content/50">{customer.email}</div>
                  </td>
                  <td className="text-xs">{customer.company || "—"}</td>
                  <td>
                    <StatusBadge value={customer.status} />
                  </td>
                  <td className="text-xs">{formatDate(customer.createdAt)}</td>
                  <td className="text-right">
                    <Link className="btn btn-xs" href={`/customers/${customer.id}`}>
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {data ? <Pagination page={data.page} limit={data.limit} total={data.total} onPage={(page) => setFilters({ ...filters, page })} /> : null}
    </>
  );
}
