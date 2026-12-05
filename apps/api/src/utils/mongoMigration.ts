import { MongoClient } from "mongodb";

/**
 * Safe, idempotent one-time migration from an external MongoDB (e.g. Atlas)
 * into the active MongoDB instance when MIGRATE_FROM_MONGO_URI is configured.
 * Read-only on the source database; uses upsert-by-_id so re-runs are safe.
 */
export async function runOneTimeMongoMigration(
  targetClient: MongoClient,
  targetUri: string,
): Promise<void> {
  const sourceUri = process.env.MIGRATE_FROM_MONGO_URI?.trim();
  if (!sourceUri || sourceUri === targetUri) {
    return;
  }

  console.log("[MongoMigration] MIGRATE_FROM_MONGO_URI detected. Starting idempotent migration...");
  const sourceClient = new MongoClient(sourceUri, {
    serverSelectionTimeoutMS: 15000,
  });

  try {
    await sourceClient.connect();
    const sourceDb = sourceClient.db();
    const targetDb = targetClient.db();

    const collections = await sourceDb
      .listCollections({}, { nameOnly: true })
      .toArray();

    let totalCopied = 0;
    for (const colInfo of collections) {
      const name = colInfo.name;
      if (!name || name.startsWith("system.")) continue;

      const srcCol = sourceDb.collection(name);
      const dstCol = targetDb.collection(name);

      const sourceCount = await srcCol.countDocuments();
      if (sourceCount === 0) {
        console.log(`[MongoMigration] ${name}: source=0 (skipped)`);
        continue;
      }

      const cursor = srcCol.find({});
      let batch: any[] = [];
      let copied = 0;

      for await (const doc of cursor) {
        batch.push({
          replaceOne: {
            filter: { _id: doc._id },
            replacement: doc,
            upsert: true,
          },
        });

        if (batch.length >= 250) {
          await dstCol.bulkWrite(batch, { ordered: false });
          copied += batch.length;
          batch = [];
        }
      }

      if (batch.length > 0) {
        await dstCol.bulkWrite(batch, { ordered: false });
        copied += batch.length;
      }

      const targetCount = await dstCol.countDocuments();
      totalCopied += copied;
      console.log(
        `[MongoMigration] ${name}: source=${sourceCount}, upserted=${copied}, target=${targetCount}`,
      );
    }

    console.log(
      `[MongoMigration] Completed successfully! Total documents upserted: ${totalCopied}`,
    );
  } catch (err) {
    console.error("[MongoMigration] Migration failed:", err);
  } finally {
    await sourceClient.close().catch(() => {});
  }
}
