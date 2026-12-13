// Live bell updates. One Postgres connection per server process LISTENs for the
// `notification_changed` events the database sends when a user's notifications change
// (see the notification_events migration), and passes each one to that user's open streams.
// LISTEN needs a direct connection: a transaction pooler (e.g. Neon's pooled URL) drops it.
// So DIRECT_URL when set (deployed), else DATABASE_URL (local Postgres is direct already).

import { Client } from "pg";

export type Subscriber = {
  /** Something in this user's notifications changed. */
  changed: () => void;
  /** The database connection was lost: end the stream so the browser reconnects. */
  lost: () => void;
};

// Kept on globalThis so development hot reloads reuse the connection, like the Prisma client.
const shared = globalThis as unknown as {
  liveSubscribers?: Map<string, Set<Subscriber>>;
  liveConnection?: Promise<Client>;
};
const subscribers = (shared.liveSubscribers ??= new Map());

function listen(): Promise<Client> {
  if (shared.liveConnection) return shared.liveConnection;

  const client = new Client({
    connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL,
  });
  const connection = client
    .connect()
    .then(() => client.query("LISTEN notification_changed"))
    .then(() => client);

  const lost = () => {
    if (shared.liveConnection !== connection) return;
    shared.liveConnection = undefined;
    client.end().catch(() => {});
    for (const set of [...subscribers.values()]) for (const s of [...set]) s.lost();
  };
  client.on("notification", ({ payload }) => {
    for (const s of subscribers.get(payload ?? "") ?? []) s.changed();
  });
  client.on("error", lost);
  client.on("end", lost);
  connection.catch(lost);

  shared.liveConnection = connection;
  return connection;
}

/** Starts passing a user's changes to `subscriber`. Returns the function that stops it. */
export async function subscribe(userId: string, subscriber: Subscriber): Promise<() => void> {
  await listen();
  const set = subscribers.get(userId) ?? new Set<Subscriber>();
  subscribers.set(userId, set);
  set.add(subscriber);
  return () => {
    set.delete(subscriber);
    if (set.size === 0 && subscribers.get(userId) === set) subscribers.delete(userId);
  };
}
