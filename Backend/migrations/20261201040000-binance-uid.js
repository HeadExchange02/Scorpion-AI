/**
 * Manual Binance payments: orders accept method "binance_uid", agents get `priceUsdt`,
 * settings get the Binance UID fields, and money currencies may be up to 5 letters (USDT).
 * Re-applies every collection's validator from the current models.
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

// Validators are additive (new enum value, new optional fields, longer max length): nothing to undo safely.
export async function down() {}
