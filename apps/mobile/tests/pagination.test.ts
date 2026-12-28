import assert from "node:assert/strict";
import { test } from "node:test";
import {
  appendPage,
  firstOf,
  pageQuery,
  paginate,
} from "../src/api/pagination";

const rows = ["b", "e", "a", "d", "c"].map((id) => ({ id }));
const key = (r: { id: string }) => r.id;

test("paginate walks a list newest first and ends with a null cursor", () => {
  const one = paginate(rows, key, { limit: 2 });
  assert.deepEqual(one.items.map(key), ["e", "d"]);
  const two = paginate(rows, key, { limit: 2, cursor: one.nextCursor });
  assert.deepEqual(two.items.map(key), ["c", "b"]);
  const three = paginate(rows, key, { limit: 2, cursor: two.nextCursor });
  assert.deepEqual(three.items.map(key), ["a"]);
  assert.equal(three.nextCursor, null);
});

test("paginate keeps the page size between 1 and 100", () => {
  assert.equal(paginate(rows, key, { limit: 0 }).items.length, 1);
  const many = Array.from({ length: 150 }, (_, i) => ({
    id: String(i).padStart(3, "0"),
  }));
  assert.equal(paginate(many, key, { limit: 500 }).items.length, 100);
  assert.equal(paginate(many, key).items.length, 20);
});

test("firstOf shows a slice and says how many are left", () => {
  assert.deepEqual(firstOf([1, 2, 3, 4, 5], 2), {
    shown: [1, 2],
    remaining: 3,
  });
  assert.deepEqual(firstOf([1, 2], 12), { shown: [1, 2], remaining: 0 });
});

test("appendPage never shows a row twice", () => {
  const merged = appendPage(
    [{ id: "a" }, { id: "b" }],
    [{ id: "b" }, { id: "c" }],
  );
  assert.deepEqual(merged.map(key), ["a", "b", "c"]);
});

test("pageQuery builds the query string the server reads", () => {
  assert.equal(pageQuery(), "");
  assert.equal(pageQuery({ limit: 20 }), "?limit=20");
  assert.equal(
    pageQuery({ limit: 5, cursor: "a b" }, { status: "done" }),
    "?status=done&limit=5&cursor=a+b",
  );
  assert.equal(pageQuery({ cursor: null }, { status: undefined }), "");
});
