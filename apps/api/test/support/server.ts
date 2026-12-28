import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createApp, type AppOptions } from "../../src/app.ts";
import { openDb, type DB } from "../../src/db.ts";

/**
 * Starts the real API on a free port with a fresh in-memory database, for
 * integration tests. Call `stop()` in an `after` hook.
 */
export function startTestServer(options: AppOptions = {}) {
  const db: DB = openDb(":memory:");
  const server = createApp(db, { authLimit: 1000, ...options }).listen(0);
  const base = () =>
    `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  async function call(
    method: string,
    path: string,
    { token, body }: { token?: string; body?: unknown } = {},
  ) {
    const res = await fetch(base() + path, {
      method,
      headers: {
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    return {
      status: res.status,
      headers: res.headers,
      body: text ? JSON.parse(text) : undefined,
    };
  }

  async function signUp(email: string, name = "Test") {
    const res = await call("POST", "/auth/register", {
      body: { email, password: "correct horse", name },
    });
    assert.equal(res.status, 201);
    return res.body.token as string;
  }

  const stop = () =>
    new Promise<void>((resolve) =>
      server.close(() => {
        if (db.isOpen) db.close();
        resolve();
      }),
    );

  return { db, base, call, signUp, stop };
}
