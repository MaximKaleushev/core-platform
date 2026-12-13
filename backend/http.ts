import { z } from "zod";
import type { Request, Response, NextFunction } from "express";
import { MulterError } from "multer";
import mongoose from "mongoose";

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const objectId = z
  .string()
  .regex(/^[a-f0-9]{24}$/, "Некорректный идентификатор");
export const field = (max: number) =>
  z
    .string()
    .trim()
    .min(1, "Заполните обязательные поля")
    .max(max, "Максимум " + max + " символов");

export function handleError(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (
    error &&
    typeof error === "object" &&
    "status" in error &&
    error.status === 404 &&
    !(error instanceof HttpError)
  )
    return res.status(404).json({ message: "Файл не найден" });
  if (error instanceof HttpError)
    return res.status(error.status).json({ message: error.message });
  if (error instanceof z.ZodError)
    return res.status(400).json({ message: error.issues[0].message });
  if (
    error instanceof MulterError ||
    (error &&
      typeof error === "object" &&
      "status" in error &&
      [400, 413].includes(Number(error.status)))
  )
    return res
      .status(400)
      .json({ message: "Проверьте размер и формат данных" });
  if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000)
    return res.status(409).json({ message: "Такая запись уже существует" });
  if (error instanceof mongoose.Error.VersionError)
    return res
      .status(409)
      .json({ message: "Данные изменились. Обновите страницу." });
  console.error(error instanceof Error ? error.name : "Unknown server error");
  return res
    .status(500)
    .json({ message: "Ошибка сервера. Попробуйте ещё раз." });
}
