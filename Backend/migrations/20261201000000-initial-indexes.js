/**
 * Initial schema: creates every collection's indexes defined in src/models
 * (unique slugs, entitlement user+agent uniqueness, lookup indexes).
 */
import * as models from "../src/models/index.js";

const modelList = () => Object.values(models).filter((value) => typeof value?.createIndexes === "function" && value.modelName);

export async function up() {
  for (const Model of modelList()) await Model.createIndexes();
}

export async function down({ db }) {
  for (const Model of modelList()) {
    const exists = await db.listCollections({ name: Model.collection.collectionName }).hasNext();
    if (exists) await Model.collection.dropIndexes();
  }
}
