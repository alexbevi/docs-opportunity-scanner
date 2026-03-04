import { MongoClient } from "mongodb";

import { env } from "@/lib/env";

declare global {
  var __mongoClientPromise: Promise<MongoClient> | undefined;
}

let clientPromise: Promise<MongoClient>;

if (!global.__mongoClientPromise) {
  const client = new MongoClient(env.MONGODB_URI);
  global.__mongoClientPromise = client.connect();
}

clientPromise = global.__mongoClientPromise;

export async function getMongoClient(): Promise<MongoClient> {
  return clientPromise;
}

export async function getDb() {
  const client = await getMongoClient();
  return client.db(env.MONGODB_DB_NAME);
}
