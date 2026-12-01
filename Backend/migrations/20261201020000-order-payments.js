/**
 * Phase 3: bKash payments. Orders get a `gateway` block, a "failed" status and a
 * unique index on gateway.paymentId. Re-applies the orders validator from the current models.
 */
import { buildSpec } from "../scripts/export-schema.js";

const OPTIONS = { validationLevel: "moderate", validationAction: "error" };
const orders = () => buildSpec().collections.find((c) => c.name === "orders");

export async function up({ db }) {
  const spec = orders();
  const exists = (await db.listCollections({ name: "orders" }, { nameOnly: true }).toArray()).length > 0;
  if (exists) await db.command({ collMod: "orders", validator: spec.validator, ...OPTIONS });
  else await db.createCollection("orders", { validator: spec.validator, ...OPTIONS });
  for (const index of spec.indexes) await db.collection("orders").createIndex(index.key, index.options);
}

export async function down({ db }) {
  const indexes = await db.collection("orders").indexes();
  const gateway = indexes.find((index) => index.key["gateway.paymentId"] === 1);
  if (gateway) await db.collection("orders").dropIndex(gateway.name);
}
