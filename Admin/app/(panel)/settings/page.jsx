"use client";

import { useEffect, useState } from "react";
import { api, useApi } from "@/lib/api";
import { SETTINGS_FIELDS } from "@/lib/fields";
import { useCan } from "@/components/AdminShell";
import { FormFields, pickFields } from "@/components/FormFields";
import { ErrorAlert, PageHeader, Skeleton, useAction } from "@/components/ui";

export default function SettingsPage() {
  const can = useCan();
  const { data, error, loading, reload } = useApi("/settings");
  const [value, setValue] = useState(null);
  const [errors, setErrors] = useState({});
  const { pending, run } = useAction();

  useEffect(() => {
    if (data) setValue(data);
  }, [data]);

  if (error) return <ErrorAlert error={error} onRetry={reload} />;
  if (loading || !value) return <Skeleton rows={8} />;

  async function save(event) {
    event.preventDefault();
    setErrors({});
    const { ok, error: err } = await run(() => api("/settings", { method: "PUT", body: pickFields(SETTINGS_FIELDS, value) }), "Settings saved. The website updates within a few seconds.");
    if (ok) reload();
    else if (err?.fields) setErrors(err.fields);
  }

  return (
    <>
      <PageHeader title="Site settings" description="Brand, contact details and defaults used across the public website." />
      <form onSubmit={save} className="card border border-base-content/10 bg-base-100 p-5">
        <fieldset disabled={!can("settings:write")}>
          <FormFields fields={SETTINGS_FIELDS} value={value} onChange={setValue} errors={errors} />
        </fieldset>
        {can("settings:write") ? (
          <div className="mt-5">
            <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
              Save settings
            </button>
          </div>
        ) : (
          <p className="mt-4 text-xs text-base-content/50">Your role can view settings but not change them.</p>
        )}
      </form>
    </>
  );
}
