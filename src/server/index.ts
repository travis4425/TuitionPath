import { createApp } from "./app";

const PORT = Number(process.env.PORT) || 4177;
const HOST = process.env.HOST || "127.0.0.1";

const app = createApp();
app.listen(PORT, HOST, () => {
  console.log(`TuitionPath API listening at http://${HOST}:${PORT}`);
});
