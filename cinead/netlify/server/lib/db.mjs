import { getDatabase } from "@netlify/database";

// Created on first use so a database problem never stops the server from starting.
let connection;

export function database() {
  connection ??= getDatabase();
  return connection;
}

export function sql(...args) {
  return database().sql(...args);
}

// Runs `work` inside a transaction that holds a lock for `lockKey`, so two
// requests for the same account can't both pass an allowance check.
export async function withLock(lockKey, work) {
  const client = await database().pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [lockKey]);
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
