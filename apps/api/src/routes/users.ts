import { Hono } from "hono";

export const usersRouter = new Hono();

usersRouter.get("/me", (c) =>
  c.json({ user: null, note: "auth not wired yet" }),
);

usersRouter.get("/:username", (c) => {
  const username = c.req.param("username");
  return c.json({ username, track_record: [], note: "stub" });
});

usersRouter.get("/:username/balance", (c) => {
  const username = c.req.param("username");
  // Balance is always SUM(ledger.amount). No denormalised column.
  return c.json({ username, balance: 0, note: "ledger sum not implemented" });
});
