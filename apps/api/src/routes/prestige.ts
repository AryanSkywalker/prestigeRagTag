import { Hono } from "hono";

export const prestigeRouter = new Hono();

prestigeRouter.get("/", (c) => c.json({ reports: [] }));

prestigeRouter.get("/:id", (c) => {
  const id = c.req.param("id");
  return c.json({ id, locked: true, note: "paywall not implemented" });
});

prestigeRouter.post("/", (c) =>
  c.json({ note: "report creation not implemented" }, 501),
);

prestigeRouter.post("/:id/unlock", (c) => {
  const id = c.req.param("id");
  return c.json({ id, note: "unlock flow not implemented" }, 501);
});

prestigeRouter.post("/:id/rate", (c) => {
  const id = c.req.param("id");
  return c.json({ id, note: "rating not implemented" }, 501);
});
