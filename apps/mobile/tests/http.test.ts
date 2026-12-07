import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApiError, createClient } from "../src/lib/http";

const reply = (status: number, body: unknown) =>
  (async () =>
    new Response(body === undefined ? "" : JSON.stringify(body), {
      status,
    })) as unknown as typeof fetch;

describe("API client", () => {
  it("sends the token and parses JSON", async () => {
    let seen: Headers | undefined;
    const request = createClient({
      baseUrl: "http://api.test",
      getToken: () => "abc",
      fetchImpl: (async (_url: string, init: RequestInit) => {
        seen = new Headers(init.headers);
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }) as unknown as typeof fetch,
    });
    assert.deepEqual(await request("GET", "/health"), { ok: true });
    assert.equal(seen?.get("authorization"), "Bearer abc");
  });

  it("turns errors into readable messages with field hints", async () => {
    const request = createClient({
      baseUrl: "",
      getToken: () => null,
      fetchImpl: reply(400, {
        error: "Please check the highlighted fields.",
        fields: { kcal: "Too high" },
      }),
    });
    await assert.rejects(request("POST", "/meals", {}), (e: unknown) => {
      assert.ok(e instanceof ApiError);
      assert.equal(e.status, 400);
      assert.equal(e.fields.kcal, "Too high");
      return true;
    });
  });

  it("signs out on an expired session, with the server's reason", async () => {
    let why: string | null = null;
    const request = createClient({
      baseUrl: "",
      getToken: () => "old",
      onUnauthorized: (message) => (why = message),
      fetchImpl: reply(401, {
        error: "You were signed out after 15 minutes without activity.",
        reason: "idle",
      }),
    });
    await assert.rejects(request("GET", "/me"));
    assert.equal(why, "You were signed out after 15 minutes without activity.");
  });

  it("explains when the server can't be reached", async () => {
    const request = createClient({
      baseUrl: "",
      getToken: () => null,
      fetchImpl: (async () => {
        throw new TypeError("Network request failed");
      }) as unknown as typeof fetch,
    });
    await assert.rejects(
      request("GET", "/health"),
      (e: unknown) => e instanceof ApiError && e.status === 0,
    );
  });
});
