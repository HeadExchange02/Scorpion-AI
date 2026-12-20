/**
 * Writes docs/database/SCHEMA.md from the SQL files in Backend/migrations.
 * The migrations are applied to a throw-away in-memory Postgres, so this never touches Supabase.
 * Run: npm run schema:export   (after adding a migration)
 */
import { readFile, readdir, writeFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const MIGRATIONS = new URL("../migrations/", import.meta.url);
const OUT = new URL("../../docs/database/SCHEMA.md", import.meta.url);

const PURPOSE = {
  agent_runs: "Every agent run (who, which agent, status, duration, output)",
  agents: "Agents = finished n8n workflows offered on the site",
  api_keys: "Hashed API keys (for the future MCP server / integrations)",
  audit_logs: "Who did what in admin / sensitive actions",
  case_studies: "Case studies",
  consents: "Privacy consent records",
  content_versions: "Page snapshots for restore",
  customer_accounts: "Customer credentials (hashed password)",
  customer_rate_limits: "Customer login rate limits",
  customer_sessions: "Customer sessions",
  customer_users: "Customers",
  customer_verifications: "Customer email / reset tokens",
  entitlement_events: "History of every grant / lock / unlock / expiry change",
  entitlements: "Which customer can use which agent (status, start, expiry)",
  faqs: "FAQs",
  lead_activities: "Lead status changes and notes",
  leads: "Hire / contact form enquiries",
  media_assets: "Media library (image / video URLs)",
  orders: "Payments (manual by admin, bKash checkout, Binance UID)",
  pages: "Pages with their homepage sections",
  portfolio_items: "Portfolio items",
  posts: "Blog posts",
  pricing_plans: "Pricing plans",
  services: "Services",
  site_settings: "Site-wide settings (one row, key = site)",
  staff_accounts: "Staff credentials (hashed password)",
  staff_rate_limits: "Staff login rate limits",
  staff_sessions: "Staff sessions",
  staff_two_factors: "Staff 2FA secrets and backup codes",
  staff_users: "Staff accounts",
  staff_verifications: "Staff verification tokens",
  testimonials: "Testimonials",
};

const db = await PGlite.create();
for (const file of (await readdir(MIGRATIONS)).filter((name) => name.endsWith(".sql")).sort()) await db.exec(await readFile(new URL(file, MIGRATIONS), "utf8"));

const { rows: columns } = await db.query("select table_name, column_name, data_type, udt_name, is_nullable, column_default from information_schema.columns where table_schema = 'public' order by table_name, ordinal_position");
const { rows: rules } = await db.query("select conrelid::regclass::text as table_name, pg_get_constraintdef(oid) as rule from pg_constraint where connamespace = 'public'::regnamespace and contype in ('c','f','u') order by 1, contype, 2");
const { rows: indexes } = await db.query("select tablename as table_name, indexdef from pg_indexes where schemaname = 'public' and indexname not like '%_pkey' and indexname not like '%_key' order by 1, indexname");
await db.close();

const tables = [...new Set(columns.map((column) => column.table_name))];
const missing = tables.filter((name) => !PURPOSE[name]);
if (missing.length) throw new Error(`Add a purpose for: ${missing.join(", ")}`);

const lines = [
  "# Scorpion AI database (Supabase Postgres)",
  "",
  "Generated from `Backend/migrations/*.sql` by `npm run schema:export`. Do not edit by hand.",
  "",
  "- Bilingual text is jsonb `{ en, bn }`. Money is jsonb `{ amount (minor units), currency }`.",
  "- Row level security is on for every table with no policies: only the Backend can read or write.",
  "- In the code, `starts_at` is `startsAt` and `id` is `_id` (see `Backend/src/db/model.js`).",
  "- `customer_*` and `staff_*` belong to Better Auth and keep its camelCase column names.",
  "",
  "| Table | Purpose |",
  "| --- | --- |",
  ...tables.map((name) => `| [${name}](#${name}) | ${PURPOSE[name]} |`),
];
const cell = (text) => String(text).replaceAll("|", "\\|");
for (const name of tables) {
  lines.push("", `## ${name}`, "", PURPOSE[name], "", "| Column | Type | Required | Default |", "| --- | --- | --- | --- |");
  for (const column of columns.filter((item) => item.table_name === name)) {
    const type = column.data_type === "ARRAY" ? `${column.udt_name.slice(1)}[]` : column.data_type.replace("timestamp with time zone", "timestamptz");
    lines.push(`| ${column.column_name} | ${type} | ${column.is_nullable === "NO" ? "yes" : ""} | ${column.column_default ? `\`${cell(column.column_default.replace(/::\w+(\[\])?$/, ""))}\`` : ""} |`);
  }
  const extra = [...rules.filter((item) => item.table_name === name).map((item) => item.rule), ...indexes.filter((item) => item.table_name === name).map((item) => item.indexdef.replace(/^CREATE (UNIQUE )?INDEX (\w+) ON public\.\w+ USING btree /, "$1INDEX "))];
  if (extra.length) lines.push("", "Rules and indexes:", "", ...extra.map((item) => `- \`${item}\``));
}
await writeFile(OUT, `${lines.join("\n")}\n`);
console.log(`Wrote ${tables.length} tables to docs/database/SCHEMA.md`);
