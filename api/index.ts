import { createApp } from "../src/server/app";

const app = createApp({
  trustProxy: true,
  serveStatic: false,
});

export default app;
