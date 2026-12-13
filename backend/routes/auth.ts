import { Router, type Request, type Response } from "express";
import { randomBytes, createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import bcrypt from "bcryptjs";
import multer from "multer";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { Session, User } from "../models/user.model";
import { field, HttpError } from "../http";

import { cookieOptions } from "../preview";

const week = 7 * 24 * 3600 * 1000;
const cookie = "core_session";
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const publicUser = (user: InstanceType<typeof User>) => ({
  _id: user.id,
  name: user.name,
  email: user.email,
  avatar: user.avatar,
  saved: user.saved,
  coursesProgress: user.coursesProgress,
});

async function login(res: Response, user: InstanceType<typeof User>) {
  const token = randomBytes(32).toString("hex");
  await Session.create({
    digest: digest(token),
    userId: user._id,
    expires: new Date(Date.now() + week),
  });
  res.cookie(cookie, token, {
    ...cookieOptions,
    maxAge: week,
  });
  res.json(publicUser(user));
}
async function current(req: Request) {
  const token = req.cookies[cookie];
  if (typeof token !== "string") return null;
  const session = await Session.findOne({
    digest: digest(token),
    expires: { $gt: new Date() },
  });
  return session ? User.findById(session.userId) : null;
}
export async function requireUser(req: Request) {
  const user = await current(req);
  if (!user) throw new HttpError(401, "Войдите в аккаунт");
  return user;
}

const password = z
  .string()
  .min(8, "Введите минимум 8 символов")
  .refine((v) => Buffer.byteLength(v) <= 72, "Пароль длиннее 72 байт");
const credentials = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Проверьте адрес почты").max(254)),
  password: z.string().min(1).max(256),
});
const limit = rateLimit({
  windowMs: 15 * 60000,
  limit: 30,
  message: { message: "Слишком много попыток. Попробуйте позже." },
});
export const auth = Router();
auth.get("/me", async (req, res) => {
  const user = await current(req);
  res.json(user ? publicUser(user) : null);
});
auth.post("/auth/register", limit, async (req, res) => {
  const data = credentials
    .extend({ password, name: field(60) })
    .parse(req.body);
  if (
    data.email.endsWith("@core.invalid") ||
    (await User.exists({ email: data.email }).collation({
      locale: "en",
      strength: 2,
    }))
  )
    throw new HttpError(409, "Эта почта уже зарегистрирована");
  const user = await User.create({
    ...data,
    password: await bcrypt.hash(data.password, 12),
  });
  await login(res, user);
});
auth.post("/auth/login", limit, async (req, res) => {
  const data = credentials.parse(req.body);
  const user = await User.findOne({ email: data.email })
    .collation({ locale: "en", strength: 2 })
    .select("+password");
  if (!user || !(await bcrypt.compare(data.password, user.password)))
    throw new HttpError(401, "Неверная почта или пароль");
  await login(res, user);
});
auth.post("/auth/logout", async (req, res) => {
  await Session.deleteOne({ digest: digest(String(req.cookies[cookie])) });
  res.clearCookie(cookie, cookieOptions).json(null);
});
auth.patch("/me", limit, async (req, res) => {
  const user = await requireUser(req);
  const data = z
    .object({
      name: field(60),
      currentPassword: z.string().max(256).optional(),
      password: password.optional(),
      avatar: imagePath.optional(),
    })
    .parse(req.body);
  if (data.password) {
    const original = await User.findById(user._id).select("+password");
    if (
      !original ||
      !(await bcrypt.compare(data.currentPassword || "", original.password))
    )
      throw new HttpError(400, "Неверный текущий пароль");
    user.password = await bcrypt.hash(data.password, 12);
  }
  user.name = data.name;
  if (data.avatar) user.avatar = data.avatar;
  await user.save();
  if (data.password) {
    await Session.deleteMany({ userId: user._id });
    return login(res, user);
  }
  res.json(publicUser(user));
});

export const imagePath = z
  .string()
  .regex(/^\/uploads\/avatars\/[a-zA-Z0-9_-]+\.(jpg|jpeg|jfif|png|webp)$/i);
const upload = multer({
  limits: { fileSize: 3 * 1024 * 1024, files: 1, fields: 0 },
});
auth.post(
  "/images",
  limit,
  async (req, res, next) => {
    await requireUser(req);
    next();
  },
  upload.single("image"),
  async (req, res) => {
    const data = req.file?.buffer;
    if (!data) throw new HttpError(400, "Выберите изображение");
    const header = data.subarray(0, 12).toString("hex");
    const extension = header.startsWith("ffd8ff")
      ? "jpg"
      : header.startsWith("89504e470d0a1a0a")
        ? "png"
        : /^52494646.{8}57454250/.test(header)
          ? "webp"
          : null;
    if (!extension)
      throw new HttpError(400, "Выберите JPEG, PNG или WebP до 3 МБ");
    const path = "uploads/avatars/" + randomUUID() + "." + extension;
    await mkdir("uploads/avatars", { recursive: true });
    await writeFile(path, data);
    res.json("/" + path);
  },
);
