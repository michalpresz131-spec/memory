"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { createHandler } = require("./handler");

function makeEvent(method, path, body) {
  return {
    requestContext: { http: { method, path } },
    rawPath: path,
    body,
  };
}

test("GET /api/leaderboard returns rows from Turso", async () => {
  let query;
  const handler = createHandler(() => ({
    execute: async (sql) => {
      query = sql;
      return { rows: [{ name: "Ada", time: 31, moves: 14 }] };
    },
  }));

  const result = await handler(makeEvent("GET", "/api/leaderboard"));
  assert.equal(result.statusCode, 200);
  assert.deepEqual(JSON.parse(result.body), {
    entries: [{ name: "Ada", time: 31, moves: 14 }],
  });
  assert.match(query, /ORDER BY time ASC, moves ASC/);
});

test("POST /api/scores validates and saves parameterized values", async () => {
  let statement;
  const handler = createHandler(() => ({
    execute: async (value) => {
      statement = value;
      return {};
    },
  }));

  const result = await handler(
    makeEvent("POST", "/api/scores", JSON.stringify({ name: " Ada ", time: 31, moves: 14 })),
  );
  assert.equal(result.statusCode, 201);
  assert.deepEqual(statement.args, ["Ada", 31, 14]);
  assert.match(statement.sql, /VALUES \(\?, \?, \?\)/);
});

test("POST /api/scores rejects invalid entries without writing", async () => {
  let didWrite = false;
  const handler = createHandler(() => ({
    execute: async () => {
      didWrite = true;
    },
  }));

  const result = await handler(
    makeEvent("POST", "/api/scores", JSON.stringify({ name: "", time: -1, moves: 0 })),
  );
  assert.equal(result.statusCode, 400);
  assert.equal(didWrite, false);
});

test("unknown routes return 404", async () => {
  const result = await createHandler()(makeEvent("GET", "/other"));
  assert.equal(result.statusCode, 404);
});
