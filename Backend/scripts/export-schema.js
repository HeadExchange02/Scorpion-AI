/**
 * Generates the full MongoDB schema from the Mongoose models + Better Auth collections:
 *   docs/database/schema.json        machine-readable spec (validators + indexes)
 *   docs/database/create-schema.mongosh.js   runnable in mongosh / Atlas shell
 *   docs/database/SCHEMA.md          readable field list
 * Run: npm run schema:export   (re-run after changing a model)
 */
import { mkdir, writeFile } from "node:fs/promises";
import mongoose from "mongoose";
import * as models from "../src/models/index.js";
import { ADMIN_COLLECTIONS } from "../src/auth/index.js";

const OUT = new URL("../../docs/database/", import.meta.url);
const NUM = ["double", "int", "long", "decimal"];

function bsonOf(schemaType) {
  switch (schemaType.instance) {
    case "String": return ["string"];
    case "Number": return NUM;
    case "Boolean": return ["bool"];
    case "Date": return ["date"];
    case "ObjectId": return ["objectId"];
    case "Buffer": return ["binData"];
    default: return null; // Mixed: any type
  }
}

function leafSchema(schemaType) {
  const types = bsonOf(schemaType);
  const out = {};
  const nullable = schemaType.defaultValue === null || (!schemaType.isRequired && schemaType.instance !== "Array");
  if (types) out.bsonType = nullable ? [...types, "null"] : types.length === 1 ? types[0] : types;
  const values = schemaType.enumValues ?? schemaType.options?.enum;
  if (Array.isArray(values) && values.length) out.enum = nullable ? [...values, null] : [...values];
  if (schemaType.options?.maxlength) out.maxLength = schemaType.options.maxlength;
  if (typeof schemaType.options?.min === "number") out.minimum = schemaType.options.min;
  if (typeof schemaType.options?.max === "number") out.maximum = schemaType.options.max;
  return out;
}

/** Converts a Mongoose schema to a $jsonSchema object (extra fields allowed). */
function toJsonSchema(schema, { root = false } = {}) {
  const properties = {};
  const required = [];
  const set = (path, value, isRequired) => {
    const parts = path.split(".");
    let node = { properties };
    for (let i = 0; i < parts.length - 1; i++) {
      node.properties[parts[i]] ??= { bsonType: "object", properties: {} };
      node = node.properties[parts[i]];
      node.properties ??= {};
    }
    node.properties[parts.at(-1)] = value;
    if (isRequired && parts.length === 1) required.push(parts[0]);
  };
  schema.eachPath((path, type) => {
    if (path === "__v" || (path === "_id" && !root)) return;
    if (type.schema && type.instance === "Array") {
      set(path, { bsonType: "array", items: toJsonSchema(type.schema) }, type.isRequired);
    } else if (type.schema) {
      set(path, { bsonType: ["object", "null"], ...toJsonSchema(type.schema) }, type.isRequired);
    } else if (type.instance === "Array") {
      const caster = type.caster ?? type.$embeddedSchemaType;
      const items = caster ? leafSchema(caster) : {};
      if (items.bsonType) items.bsonType = Array.isArray(items.bsonType) ? items.bsonType.filter((t) => t !== "null") : items.bsonType;
      set(path, { bsonType: "array", ...(Object.keys(items).length ? { items } : {}) }, type.isRequired);
    } else {
      set(path, leafSchema(type), type.isRequired);
    }
  });
  return { bsonType: "object", ...(required.length ? { required } : {}), properties };
}

const PURPOSE = {
  AgentRun: "Every agent run (who, which agent, status, duration, output)",
  Agent: "Agents = finished n8n workflows offered on the site",
  ApiKey: "Hashed API keys (for the future MCP server / integrations)",
  AuditLog: "Who did what in admin / sensitive actions",
  CaseStudy: "Case studies",
  Consent: "Privacy consent records",
  ContentVersion: "Page snapshots for restore",
  EntitlementEvent: "History of every grant / lock / unlock / expiry change",
  Entitlement: "Which customer can use which agent (status, start, expiry)",
  Faq: "FAQs",
  LeadActivity: "Lead status changes and notes",
  Lead: "Contact form enquiries",
  MediaAsset: "Media library (image/video URLs)",
  Order: "Payments (manual by admin, or bKash checkout)",
  Page: "Pages with embedded homepage sections",
  PortfolioItem: "Portfolio items",
  Post: "Blog posts",
  PricingPlan: "Pricing plans",
  Service: "Services",
  SiteSettings: "Site-wide settings (single document key=site)",
  Testimonial: "Testimonials",
};

function mongooseCollections() {
  return Object.values(models)
    .filter((value) => value?.prototype instanceof mongoose.Model)
    .map((Model) => ({
      name: Model.collection.collectionName,
      model: Model.modelName,
      owner: "app",
      note: PURPOSE[Model.modelName],
      validator: { $jsonSchema: toJsonSchema(Model.schema, { root: true }) },
      indexes: Model.schema.indexes().map(([key, options]) => ({ key, options: Object.fromEntries(Object.entries(options ?? {}).filter(([k]) => ["unique", "partialFilterExpression", "sparse", "expireAfterSeconds", "name"].includes(k))) })),
    }));
}

/* Better Auth collections (field names as stored by its MongoDB adapter). */
const S = { bsonType: "string" }, D = { bsonType: "date" }, B = { bsonType: "bool" }, O = { bsonType: "objectId" };
const opt = (t) => ({ bsonType: [t.bsonType, "null"] });
function authCollections() {
  const user = (extra) => ({ bsonType: "object", required: ["name", "email", "emailVerified", "createdAt", "updatedAt"], properties: { name: S, email: S, emailVerified: B, image: opt(S), createdAt: D, updatedAt: D, ...extra } });
  const session = { bsonType: "object", required: ["token", "userId", "expiresAt"], properties: { token: S, userId: O, expiresAt: D, ipAddress: opt(S), userAgent: opt(S), createdAt: D, updatedAt: D } };
  const account = { bsonType: "object", required: ["accountId", "providerId", "userId"], properties: { accountId: S, providerId: S, userId: O, password: opt(S), accessToken: opt(S), refreshToken: opt(S), idToken: opt(S), accessTokenExpiresAt: opt(D), refreshTokenExpiresAt: opt(D), scope: opt(S), createdAt: D, updatedAt: D } };
  const verification = { bsonType: "object", required: ["identifier", "value", "expiresAt"], properties: { identifier: S, value: S, expiresAt: D, createdAt: D, updatedAt: D } };
  const rateLimit = { bsonType: "object", required: ["key"], properties: { key: S, count: { bsonType: NUM }, lastRequest: { bsonType: NUM } } };
  const twoFactor = { bsonType: "object", required: ["secret", "backupCodes", "userId"], properties: { secret: S, backupCodes: S, userId: O, verified: B, failedVerificationCount: { bsonType: NUM } } };
  const roles = { bsonType: "string", enum: ["SUPER_ADMIN", "ADMIN", "MANAGER", "STAFF"] };
  const c = (name, schema, indexes, note, owner = "better-auth") => ({ name, owner, note, validator: { $jsonSchema: schema }, indexes });
  const unique = (field) => ({ key: { [field]: 1 }, options: { unique: true } });
  const plain = (field) => ({ key: { [field]: 1 }, options: {} });
  return [
    c("user", user({ phone: opt(S), company: opt(S), status: { bsonType: "string", enum: ["active", "suspended"] } }), [unique("email")], "Customers"),
    c("session", session, [unique("token"), plain("userId")], "Customer sessions"),
    c("account", account, [plain("userId")], "Customer credentials (hashed password)"),
    c("verification", verification, [plain("identifier")], "Customer email / reset tokens"),
    c("rateLimit", rateLimit, [unique("key")], "Customer auth rate limits"),
    c(ADMIN_COLLECTIONS.user, user({ role: roles, status: { bsonType: "string", enum: ["active", "disabled"] }, mustChangePassword: B, invitedBy: opt(S), twoFactorEnabled: B }), [unique("email")], "Staff accounts"),
    c(ADMIN_COLLECTIONS.session, session, [unique("token"), plain("userId")], "Staff sessions"),
    c(ADMIN_COLLECTIONS.account, account, [plain("userId")], "Staff credentials (hashed password)"),
    c(ADMIN_COLLECTIONS.verification, verification, [plain("identifier")], "Staff verification tokens"),
    c(ADMIN_COLLECTIONS.rateLimit, rateLimit, [unique("key")], "Staff auth rate limits"),
    c(ADMIN_COLLECTIONS.twoFactor, twoFactor, [plain("secret"), plain("userId")], "Staff TOTP secrets + backup codes"),
    c("_migrations", { bsonType: "object", required: ["name", "appliedAt"], properties: { name: S, appliedAt: D } }, [unique("name")], "Applied migrations (npm run migrate)", "system"),
  ];
}

export function buildSpec() {
  return { database: "scorpion_ai", generatedAt: new Date().toISOString().slice(0, 10), collections: [...mongooseCollections(), ...authCollections()].sort((a, b) => a.name.localeCompare(b.name)) };
}

function toMongosh(spec) {
  const lines = [
    "// Scorpion AI: full MongoDB schema (generated by `npm run schema:export`, do not edit by hand).",
    "// Run in mongosh / Atlas shell:  mongosh \"<your Atlas URI>\" --file create-schema.mongosh.js",
    "// Safe to re-run: existing collections get their validator updated (collMod), indexes are created if missing.",
    "// validationLevel 'moderate' + validationAction 'error': new/updated documents must match; extra fields are allowed.",
    `const target = db.getSiblingDB("${spec.database}");`,
    "const existing = new Set(target.getCollectionNames());",
    "function ensure(name, validator, indexes) {",
    "  if (existing.has(name)) target.runCommand({ collMod: name, validator, validationLevel: 'moderate', validationAction: 'error' });",
    "  else target.createCollection(name, { validator, validationLevel: 'moderate', validationAction: 'error' });",
    "  for (const [key, options] of indexes) target.getCollection(name).createIndex(key, options);",
    "  print(`ok  ${name}`);",
    "}",
    "",
  ];
  for (const c of spec.collections) {
    lines.push(`// ${c.name}${c.model ? ` (model ${c.model})` : ""}${c.note ? ` - ${c.note}` : ""}`);
    lines.push(`ensure(${JSON.stringify(c.name)}, ${JSON.stringify(c.validator, null, 2)}, ${JSON.stringify(c.indexes.map((i) => [i.key, i.options]))});`, "");
  }
  return lines.join("\n");
}

function describe(prop) {
  if (!prop) return "any";
  const t = prop.bsonType;
  const list = (Array.isArray(t) ? t : t ? [t] : ["any"]).filter((x) => !NUM.slice(1).includes(x)).map((x) => (x === "double" ? "number" : x));
  let text = list.join(" | ");
  if (prop.enum) text += ` (${prop.enum.filter((v) => v !== null).join(", ")})`;
  if (prop.bsonType === "array" && prop.items) text = `array of ${prop.items.properties ? "objects" : describe(prop.items)}`;
  return text;
}

function rows(schema, prefix = "") {
  const out = [];
  for (const [key, prop] of Object.entries(schema.properties ?? {})) {
    const name = `${prefix}${key}`;
    const req = (schema.required ?? []).includes(key) ? "yes" : "";
    out.push(`| \`${name}\` | ${describe(prop)} | ${req} |`);
    if (prop.properties && !(prop.bsonType === "array")) out.push(...rows(prop, `${name}.`));
    if (prop.bsonType === "array" && prop.items?.properties) out.push(...rows(prop.items, `${name}[].`));
  }
  return out;
}

function toMarkdown(spec) {
  const md = [`# Scorpion AI database schema (\`${spec.database}\`)`, "", `Generated from the code on ${spec.generatedAt} by \`npm run schema:export\`. Every collection also has \`_id\` (ObjectId).`, "Bilingual text fields are objects `{ en, bn }`. Money is `{ amount (minor units), currency }`.", "", "To create everything in Atlas: `mongosh \"<Atlas URI>\" --file docs/database/create-schema.mongosh.js` (or `npm run migrate` from the Backend).", "", "## Collections", ""];
  md.push("| Collection | Purpose | Owner |", "| --- | --- | --- |");
  for (const c of spec.collections) md.push(`| \`${c.name}\` | ${c.note ?? c.model} | ${({ app: "app (Mongoose)", "better-auth": "Better Auth (login)", system: "migrations" })[c.owner]} |`);
  for (const c of spec.collections) {
    md.push("", `## \`${c.name}\``, "", c.note ?? `Mongoose model \`${c.model}\``, "", "| Field | Type | Required |", "| --- | --- | --- |", ...rows(c.validator.$jsonSchema).filter((row) => !row.startsWith("| `_id`")));
    if (c.indexes.length) md.push("", `Indexes: ${c.indexes.map((i) => `\`${JSON.stringify(i.key)}\`${i.options.unique ? " unique" : ""}${i.options.partialFilterExpression ? " (active docs only)" : ""}`).join(", ")}`);
  }
  return `${md.join("\n")}\n`;
}

async function main() {
  const spec = buildSpec();
  await mkdir(OUT, { recursive: true });
  await writeFile(new URL("schema.json", OUT), `${JSON.stringify(spec, null, 2)}\n`);
  await writeFile(new URL("create-schema.mongosh.js", OUT), `${toMongosh(spec)}\n`);
  await writeFile(new URL("SCHEMA.md", OUT), toMarkdown(spec));
  console.log(`Wrote ${spec.collections.length} collections to docs/database/`);
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) main();
