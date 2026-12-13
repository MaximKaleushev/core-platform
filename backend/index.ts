import "dotenv/config";
import mongoose from "mongoose";
import { app } from "./app";
import { seed } from "./seed";

async function start() {
  const url = process.env.MONGO_URL;
  if (!url && process.env.NODE_ENV === "production")
    throw new Error("Для production нужен MONGO_URL");
  const local = url
    ? undefined
    : await (await import("./local.js")).localMongo(true);
  await mongoose.connect(url || local!.getUri("core"));
  if (local) await seed();
  const port = Number(process.env.PORT || 3000);
  const server = app.listen(port, () =>
    console.log("Core API http://localhost:" + port),
  );
  async function stop() {
    server.close();
    await mongoose.disconnect();
    await local?.stop({ doCleanup: false });
  }
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}
start().catch((e) => {
  console.error("Не удалось запустить Core:", e.message);
  process.exit(1);
});
