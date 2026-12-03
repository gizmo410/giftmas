import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const portFile = join(root, ".meteor/local/db/METEOR-PORT");
const testEmail = /@(giftmas\.test|example\.com)$/i;
const testDatabase = "giftmas-meteor-test";
const driverPath = join(
  root,
  ".meteor/local/build/programs/server/npm/node_modules/meteor/npm-mongo/node_modules/mongodb/lib/index.js",
);

function mongoDriver() {
  const require = createRequire(join(root, "package.json"));
  if (existsSync(driverPath)) return require(driverPath);
  return require("mongodb");
}

async function removeTestUsers(db) {
  const users = db.collection("users");
  const matches = await users
    .find({ "emails.address": testEmail }, { projection: { _id: 1 } })
    .toArray();
  const ownerIds = matches.map((user) => user._id);
  if (ownerIds.length === 0) return 0;

  const parties = await db
    .collection("parties")
    .find({ ownerId: { $in: ownerIds } }, { projection: { _id: 1 } })
    .toArray();
  const partyIds = parties.map((party) => party._id);
  if (partyIds.length > 0) {
    await db.collection("assignments").deleteMany({ partyId: { $in: partyIds } });
    await db.collection("participants").deleteMany({
      $or: [{ partyId: { $in: partyIds } }, { ownerId: { $in: ownerIds } }],
    });
    await db.collection("parties").deleteMany({ _id: { $in: partyIds } });
  }
  await users.deleteMany({ _id: { $in: ownerIds } });
  return ownerIds.length;
}

if (!existsSync(portFile)) {
  console.log("Local database is not running; skipped test-account cleanup.");
  process.exit(0);
}

const port = readFileSync(portFile, "utf8").trim();
let client;
try {
  const { MongoClient } = mongoDriver();
  client = new MongoClient(`mongodb://127.0.0.1:${port}`, {
    serverSelectionTimeoutMS: 2000,
  });
  await client.connect();
  const removed = await removeTestUsers(client.db("meteor"));
  await client.db(testDatabase).dropDatabase();
  console.log(
    removed === 0
      ? "Local database has no test accounts."
      : `Removed ${removed} test account${removed === 1 ? "" : "s"} from the local database.`,
  );
} catch (error) {
  if (error?.name === "MongoServerSelectionError" || error?.code === "ECONNREFUSED") {
    console.log("Local database is not running; skipped test-account cleanup.");
    process.exit(0);
  }
  console.error(error);
  process.exit(1);
} finally {
  await client?.close();
}
