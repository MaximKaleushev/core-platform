import express from "express";
import { frameAncestors } from "./preview";
import cookieParser from "cookie-parser";
import path from "node:path";
import { auth } from "./routes/auth";
import { courses } from "./routes/courses";
import { handleError, HttpError } from "./http";

export const app = express();
app.disable("x-powered-by");
if (process.env.TRUST_PROXY_HOPS)
  app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS));
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Security-Policy",
    `default-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' https: data:; frame-ancestors ${frameAncestors}; object-src 'none'; base-uri 'self'`,
  );
  next();
});
app.use(
  "/api",
  (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "GET" && req.get("X-Core") !== "1")
      throw new HttpError(403, "Необходим заголовок X-Core");
    next();
  },
  express.json({ limit: "2mb" }),
  cookieParser(),
  auth,
  courses,
  () => {
    throw new HttpError(404, "Маршрут не найден");
  },
);
app.use("/uploads", express.static("uploads", { fallthrough: false }));
const web = path.resolve("../frontend/dist");
app.use(express.static(web));
app.get("/{*path}", (_req, res) => res.sendFile(path.join(web, "index.html")));
app.use(handleError);
