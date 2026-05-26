import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";

import { marketsRouter } from "./routes/markets.js";
import { prestigeRouter } from "./routes/prestige.js";
import { usersRouter } from "./routes/users.js";

const app = new Hono();

app.use("*", logger());
app.use(
  "*",
  cors({
    origin: ["http://localhost:3000"],
    credentials: true,
  }),
);

app.get("/health", (c) => c.json({ ok: true, service: "prestige-api" }));

app.route("/markets", marketsRouter);
app.route("/prestige", prestigeRouter);
app.route("/users", usersRouter);

const port = Number(process.env.PORT ?? 8787);

serve({ fetch: app.fetch, port }, ({ port }) => {
  console.log(`[prestige-api] listening on http://localhost:${port}`);
});

export type AppType = typeof app;
