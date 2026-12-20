import { query } from "../config/db.js";
import { badRequest } from "../utils/http.js";

/**
 * A small data layer over Postgres. A model maps one table:
 *   - JS field `startsAt` <-> column `starts_at`; the primary key is `_id` in JS and `id` in SQL.
 *   - Defaults, allowed values and unique rules live in the database (Backend/migrations/*.sql).
 *   - Every value is sent as a query parameter and field names are checked against the model,
 *     so nothing from a request can become SQL.
 *
 * Filters:   { status: "NEW", expiresAt: { $gt: now }, "title.en": { $contains: "bot" }, $or: [...] }
 * Operators: $in $ne $gt $gte $lt $lte $contains (case-insensitive text search)
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isValidId = (value) => UUID.test(String(value ?? ""));

const snake = (name) => name.replace(/[A-Z]/g, (char) => `_${char.toLowerCase()}`);
const COMPARE = { $gt: ">", $gte: ">=", $lt: "<", $lte: "<=" };

/* ------------------------------- field kinds ------------------------------ */

export const localized = (value) => ({ en: value?.en ?? "", bn: value?.bn ?? "" });

/** Kinds stored as jsonb. Each one fills in missing parts. A model may also pass its own function. */
const JSON_KINDS = {
  json: (value) => value,
  localized,
  list: (value) => ({ en: value?.en ?? [], bn: value?.bn ?? [] }),
  money: (value) => ({ amount: value?.amount ?? 0, currency: value?.currency ?? "BDT" }),
  seo: (value) => ({ title: localized(value?.title), description: localized(value?.description) }),
};
const isJson = (kind) => typeof kind === "function" || Object.hasOwn(JSON_KINDS, kind);

function toParam(kind, value) {
  if (value === null) return null;
  if (kind === "date") {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) throw badRequest("Invalid date.");
    return date;
  }
  if (isJson(kind)) return JSON.stringify((typeof kind === "function" ? kind : JSON_KINDS[kind])(value));
  return value;
}

/* ---------------------------------- rows ---------------------------------- */

/** One row. Change its fields, then `save()`; only changed columns are written. */
class Doc {
  #model;
  #saved;

  constructor(model, row) {
    this.#model = model;
    this.#load(row);
  }
  #load(row) {
    Object.assign(this, row);
    this.#saved = structuredClone(row);
  }
  set(data) {
    for (const [key, value] of Object.entries(data)) if (value !== undefined) this[key] = value;
    return this;
  }
  toObject() {
    return structuredClone({ ...this });
  }
  async save() {
    const changes = {};
    for (const key of Object.keys(this.#model.fields)) {
      if (this[key] !== undefined && JSON.stringify(this[key]) !== JSON.stringify(this.#saved[key])) changes[key] = this[key];
    }
    if (!Object.keys(changes).length) return this;
    const row = await this.#model.updateRow({ _id: this._id }, changes);
    if (!row) throw new Error(`${this.#model.name} ${this._id} no longer exists.`);
    this.#load(row);
    return this;
  }
}

/* --------------------------------- queries -------------------------------- */

/** Awaitable query: `await Lead.find({ ... }).sort({ createdAt: -1 }).limit(20).lean()` */
class Query {
  constructor(model, filter, { one = false } = {}) {
    Object.assign(this, { model, filter, one, order: [], max: one ? 1 : null, offset: 0, plain: false, populated: null });
    this.fields = new Set(model.visible);
  }
  sort(spec) {
    this.order = Object.entries(spec).map(([field, dir]) => `${this.model.column(field)} ${dir === -1 ? "desc" : "asc"}`);
    return this;
  }
  limit(count) {
    this.max = Math.max(0, Math.trunc(count));
    return this;
  }
  skip(count) {
    this.offset = Math.max(0, Math.trunc(count));
    return this;
  }
  /** Return plain objects instead of saveable rows. */
  lean() {
    this.plain = true;
    return this;
  }
  /** "a b" = only these, "-a -b" = all except these, "+n8n" = also include a hidden field. */
  select(spec) {
    const names = spec.split(/\s+/).filter(Boolean);
    const only = names.filter((name) => !/^[+-]/.test(name));
    if (only.length) this.fields = new Set(["_id", ...only]);
    for (const name of names) {
      if (name[0] === "-") this.fields.delete(name.slice(1));
      if (name[0] === "+") this.fields.add(name.slice(1));
    }
    return this;
  }
  /** Replaces an id field with the row it points to (null when it no longer exists). */
  populate({ path, select, model }) {
    this.populated = { path, select, model };
    return this;
  }
  async run() {
    const params = [];
    const columns = [...this.fields].map((field) => `${this.model.column(field)} as "${field}"`).join(", ");
    let sql = `select ${columns} from ${this.model.table}${this.model.where(this.filter, params)}`;
    if (this.order.length) sql += ` order by ${this.order.join(", ")}`;
    if (this.max !== null) sql += ` limit ${this.max}`;
    if (this.offset) sql += ` offset ${this.offset}`;
    const rows = await query(sql, params);
    if (this.populated && rows.length) {
      const { path, select, model } = this.populated;
      const ids = [...new Set(rows.map((row) => row[path]).filter(Boolean))];
      const related = new Map((await model.find({ _id: { $in: ids } }).select(select).lean()).map((row) => [row._id, row]));
      for (const row of rows) row[path] = related.get(row[path]) ?? null;
    }
    const result = this.plain ? rows : rows.map((row) => new Doc(this.model, row));
    return this.one ? (result[0] ?? null) : result;
  }
  then(resolve, reject) {
    return this.run().then(resolve, reject);
  }
}

/* ---------------------------------- model --------------------------------- */

class Model {
  constructor(name, table, fields, { hidden = [], updatedAt = true } = {}) {
    this.name = name;
    this.tableName = table;
    this.table = `public.${table}`;
    this.hasUpdatedAt = updatedAt;
    this.fields = { ...fields, createdAt: "date", ...(updatedAt ? { updatedAt: "date" } : {}) };
    this.visible = ["_id", ...Object.keys(this.fields).filter((field) => !hidden.includes(field))];
    this.returning = ["_id", ...Object.keys(this.fields)].map((field) => `${this.column(field)} as "${field}"`).join(", ");
  }

  /** SQL for a known field; "gateway.paymentId" reads one key of a jsonb column. Unknown names throw. */
  column(field) {
    if (field === "_id") return "id";
    const [base, key, extra] = field.split(".");
    const known = Object.hasOwn(this.fields, base) && extra === undefined && (key === undefined || (/^\w+$/.test(key) && isJson(this.fields[base])));
    if (!known) throw new Error(`Unknown field "${field}" on ${this.name}.`);
    return key ? `"${snake(base)}"->>'${key}'` : `"${snake(base)}"`;
  }

  /** " where ..." for a filter; values are pushed to `params`. */
  where(filter, params) {
    const bind = (value) => `$${params.push(value)}`;
    const build = (item) =>
      Object.entries(item).flatMap(([field, value]) => {
        if (field === "$or") return `(${value.map((option) => `(${build(option).join(" and ")})`).join(" or ")})`;
        const column = this.column(field);
        if (value === undefined) throw new Error(`Filter "${field}" on ${this.name} is undefined.`);
        if (value === null) return `${column} is null`;
        if (typeof value !== "object" || value instanceof Date) return `${column} = ${bind(value)}`;
        return Object.entries(value).map(([op, operand]) => {
          if (op === "$in") return `(${column})::text = any(${bind(operand.map(String))}::text[])`;
          if (op === "$ne") return operand === null ? `${column} is not null` : `${column} is distinct from ${bind(operand)}`;
          if (op === "$contains") return `${column} ilike ${bind(`%${String(operand).replace(/[\\%_]/g, "\\$&")}%`)}`;
          if (Object.hasOwn(COMPARE, op)) return `${column} ${COMPARE[op]} ${bind(operand)}`;
          throw new Error(`Unknown filter operator ${op}.`);
        });
      });
    const parts = build(filter);
    return parts.length ? ` where ${parts.join(" and ")}` : "";
  }

  find(filter = {}) {
    return new Query(this, filter);
  }
  findOne(filter = {}) {
    return new Query(this, filter, { one: true });
  }
  findById(id) {
    return this.findOne({ _id: id });
  }
  async exists(filter) {
    return Boolean(await this.findOne(filter).select("_id").lean());
  }
  async countDocuments(filter = {}) {
    const params = [];
    return (await query(`select count(*)::int as total from ${this.table}${this.where(filter, params)}`, params))[0].total;
  }

  #insert(data, params) {
    const columns = [];
    const values = [];
    for (const [field, value] of Object.entries(data)) {
      const kind = this.fields[field];
      if (value === undefined || !kind) continue; // unknown fields are ignored, the database fills in defaults
      columns.push(this.column(field));
      values.push(`$${params.push(toParam(kind, value))}${isJson(kind) ? "::jsonb" : ""}`);
    }
    return columns.length ? `insert into ${this.table} (${columns.join(", ")}) values (${values.join(", ")})` : `insert into ${this.table} default values`;
  }
  async create(data) {
    const params = [];
    return new Doc(this, (await query(`${this.#insert(data, params)} returning ${this.returning}`, params))[0]);
  }
  /** Inserts unless a unique rule (slug, settings key) already has it. Returns true when a row was added. */
  async createIfMissing(data) {
    const params = [];
    return (await query(`${this.#insert(data, params)} on conflict do nothing returning id`, params)).length > 0;
  }

  /**
   * One UPDATE statement, so a filter like `{ _id, status: "pending" }` is safe when two requests
   * race: only one gets the row back. "gateway.trxId" changes one key of a jsonb column.
   */
  async updateRow(filter, data) {
    if (!filter._id) throw new Error(`${this.name} updates need an _id.`);
    const params = [];
    const sets = [];
    const patches = {};
    for (const [field, value] of Object.entries(data)) {
      if (value === undefined || field === "_id") continue;
      const [base, key] = field.split(".");
      if (key) {
        this.column(field); // checks the name
        (patches[base] ??= {})[key] = value;
      } else if (this.fields[field]) {
        const kind = this.fields[field];
        sets.push(`${this.column(field)} = $${params.push(toParam(kind, value))}${isJson(kind) ? "::jsonb" : ""}`);
      }
    }
    for (const [base, patch] of Object.entries(patches)) {
      const column = this.column(base);
      sets.push(`${column} = coalesce(${column}, '{}'::jsonb) || $${params.push(JSON.stringify(patch))}::jsonb`);
    }
    if (!sets.length) return this.findOne(filter).lean();
    if (this.hasUpdatedAt && data.updatedAt === undefined) sets.push("updated_at = now()");
    return (await query(`update ${this.table} set ${sets.join(", ")}${this.where(filter, params)} returning ${this.returning}`, params))[0] ?? null;
  }
  async updateOne(filter, data) {
    return { matchedCount: (await this.updateRow(filter, data)) ? 1 : 0 };
  }
  /** Returns the updated row, or null when nothing matched. */
  async findOneAndUpdate(filter, data) {
    const row = await this.updateRow(filter, data);
    return row ? new Doc(this, row) : null;
  }

  /** Saves a display order in one statement: ids[0] gets position 0, and so on. */
  async setPositions(ids) {
    await query(`update ${this.table} t set position = o.place - 1 from unnest($1::uuid[]) with ordinality as o(id, place) where t.id = o.id`, [ids]);
  }
}

export const defineModel = (name, table, fields, options) => new Model(name, table, fields, options);
