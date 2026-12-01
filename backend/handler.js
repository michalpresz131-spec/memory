"use strict";

const MAX_NAME_LENGTH = 18;
const MAX_TIME_SECONDS = 86400;
const MAX_MOVES = 1000;
let client;

function getClient() {
  if (client) return client;

  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;
  if (!url || !authToken) {
    throw new Error("TURSO_DATABASE_URL and TURSO_AUTH_TOKEN must be configured.");
  }

  const { createClient } = require("@libsql/client/web");
  client = createClient({ url, authToken });
  return client;
}

function response(statusCode, body) {
  return {
    statusCode,
    headers: {
      "content-type": "application/json",
      "access-control-allow-origin": "*",
    },
    body: JSON.stringify(body),
  };
}

function parseScore(body) {
  const entry = JSON.parse(body);
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
    throw new Error("Score must be a JSON object.");
  }

  const name = typeof entry.name === "string" ? entry.name.trim() : "";
  if (!name || name.length > MAX_NAME_LENGTH) {
    throw new Error(`Name must contain 1-${MAX_NAME_LENGTH} characters.`);
  }
  if (!Number.isInteger(entry.time) || entry.time < 0 || entry.time > MAX_TIME_SECONDS) {
    throw new Error("Time must be a whole number between 0 and 86400 seconds.");
  }
  if (!Number.isInteger(entry.moves) || entry.moves < 1 || entry.moves > MAX_MOVES) {
    throw new Error("Moves must be a whole number between 1 and 1000.");
  }

  return { name, time: entry.time, moves: entry.moves };
}

function createHandler(clientProvider = getClient) {
  return async function handler(event) {
    const method = event.requestContext?.http?.method;
    const path = event.rawPath || event.requestContext?.http?.path;

    if (method === "GET" && path === "/api/leaderboard") {
      try {
        const result = await clientProvider().execute(
          "SELECT name, time, moves FROM scores ORDER BY time ASC, moves ASC, id ASC LIMIT 100",
        );
        return response(200, {
          entries: result.rows.map((row) => ({
            name: row.name,
            time: Number(row.time),
            moves: Number(row.moves),
          })),
        });
      } catch (error) {
        console.error("Could not load leaderboard.", error);
        return response(500, { error: "Could not load leaderboard." });
      }
    }

    if (method === "POST" && path === "/api/scores") {
      let entry;
      try {
        const body = event.isBase64Encoded
          ? Buffer.from(event.body || "", "base64").toString("utf8")
          : event.body || "";
        entry = parseScore(body);
      } catch (error) {
        return response(400, { error: error.message });
      }

      try {
        await clientProvider().execute({
          sql: "INSERT INTO scores (name, time, moves) VALUES (?, ?, ?)",
          args: [entry.name, entry.time, entry.moves],
        });
        return response(201, { saved: true });
      } catch (error) {
        console.error("Could not save score.", error);
        return response(500, { error: "Could not save score." });
      }
    }

    return response(404, { error: "Not found." });
  };
}

exports.handler = createHandler();
exports.createHandler = createHandler;
