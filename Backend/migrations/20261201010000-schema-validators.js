/**
 * Adds $jsonSchema validators (moderate level, extra fields allowed) to every
 * collection, using the same spec as docs/database/create-schema.mongosh.js.
 */
import { buildSpec } from "../scripts/export-schema.js";

const OPTIONS = { validationLevel: "moderate", validationAction: "error" };

export async function up({ db }) {
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name));
  for (const c of buildSpec().collections) {
    if (existing.has(c.name)) await db.command({ collMod: c.name, validator: c.validator, ...OPTIONS });
    else await db.createCollection(c.name, { validator: c.validator, ...OPTIONS });
    for (const index of c.indexes) await db.collection(c.name).createIndex(index.key, index.options);
  }
}

export async function down({ db }) {
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name));
  for (const c of buildSpec().collections) {
    if (existing.has(c.name)) await db.command({ collMod: c.name, validator: {}, validationLevel: "off" });
  }
}
