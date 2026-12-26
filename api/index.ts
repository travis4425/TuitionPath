import { createApp } from "../src/server/app.js";

const app = createApp({
  trustProxy: true,
  serveStatic: false,
});

export default app;
