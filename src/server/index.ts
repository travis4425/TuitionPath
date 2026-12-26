import { createApp } from "./app.js";

const PORT = Number(process.env.PORT) || 4177;
const HOST = process.env.HOST || "127.0.0.1";

const app = createApp();
app.listen(PORT, HOST, () => {
  console.log(`UniAtlas API listening at http://${HOST}:${PORT}`);
});
