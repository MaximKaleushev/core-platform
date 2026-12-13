import sanitize from "sanitize-html";
import { z } from "zod";
import { Course, type CourseDocument } from "./models/course.model";
import { TestAnswer } from "./models/testAnswer.model";
import { field, HttpError, objectId } from "./http";
import { imagePath } from "./routes/auth";

export function clean(html: string) {
  return sanitize(html, {
    allowedTags: [
      "p",
      "div",
      "br",
      "strong",
      "em",
      "s",
      "u",
      "a",
      "h1",
      "h2",
      "h3",
      "ul",
      "ol",
      "li",
      "pre",
      "code",
      "blockquote",
      "img",
      "span",
    ],
    allowedAttributes: { a: ["href"], img: ["src", "alt"], li: ["data-list"] },
    allowedSchemes: ["https", "http", "mailto"],
    allowedClasses: {
      div: ["ql-code-block", "ql-code-block-container"],
      span: ["ql-ui"],
    },
  });
}
const question = z
  .object({
    question: field(1000),
    options: z
      .array(z.object({ answer: field(500), correct: z.boolean() }))
      .min(2, "Добавьте два варианта")
      .max(12),
  })
  .refine(
    (q) =>
      q.options.some((o) => o.correct) && q.options.some((o) => !o.correct),
    "Отметьте хотя бы один правильный ответ и оставьте хотя бы один неверный",
  )
  .transform((q) => ({
    ...q,
    multiple: q.options.filter((o) => o.correct).length > 1,
  }));

const lesson = z
  .object({
    _id: objectId.optional(),
    stepName: field(140),
    stepType: z.enum(["theory", "test"]),
    content: z.object({
      theory: z.string().max(80000).transform(clean).optional(),
      test: z.array(question).max(30).optional(),
    }),
  })
  .refine(
    (s) =>
      s.stepType === "test"
        ? s.content.test?.length
        : sanitize(s.content.theory || "", { allowedTags: [] })
            .replace(/&nbsp;/g, "")
            .trim(),
    "Заполните текст урока или добавьте вопросы теста",
  );

export const courseInput = z
  .object({
    name: field(100),
    desc: field(2000),
    tags: z.array(field(40)).max(12),
    category: field(50),
    img: imagePath.optional(),
    level: z.enum(["Начальный", "Средний", "Продвинутый"]),
    duration: z.number().int().min(1).max(60000),
    status: z.boolean(),
    modules: z
      .array(
        z.object({
          _id: objectId.optional(),
          moduleName: field(140),
          steps: z.array(lesson).max(100),
        }),
      )
      .max(50),
    __v: z.number().int().optional(),
  })
  .refine(
    (c) =>
      !c.status || (c.modules.length && c.modules.every((m) => m.steps.length)),
    "Для публикации добавьте модуль и хотя бы один урок в каждый модуль",
  );

export function edit(course: CourseDocument, body: unknown) {
  const { __v, ...data } = courseInput.parse(body);
  if (!course.isNew && __v !== course.__v)
    throw new HttpError(409, "Курс изменился. Обновите страницу.");
  const ids = new Set(
    course.modules.flatMap((m) => [
      String(m._id),
      ...m.steps.map((s) => String(s._id)),
    ]),
  );
  for (const item of data.modules.flatMap((m) => [m, ...m.steps])) {
    if (item._id && !ids.delete(item._id))
      throw new HttpError(400, "Неизвестный или повторяющийся урок");
  }
  course.set(data);
}
export async function readCourse(id: unknown, authorId?: string) {
  const course = await Course.findOne({
    _id: objectId.parse(id),
    ...(authorId ? { authorId } : { status: true }),
  });
  if (!course) throw new HttpError(404, "Курс не найден или недоступен");
  const modules = course.toObject().modules;
  const steps = modules.flatMap((m) => m.steps);
  const ids = steps.flatMap((s) => s.content.test.flatMap((q) => q.variants));
  const legacy = ids.length ? await TestAnswer.find({ _id: { $in: ids } }) : [];
  const answers = new Map(
    legacy.map((a) => [a.id, { answer: a.answer, correct: a.correct }]),
  );
  for (const step of steps) {
    step.content.theory = clean(step.content.theory || "");
    for (const q of step.content.test) {
      if (!q.options.length)
        Object.assign(q, {
          options: q.variants.flatMap((id) => answers.get(String(id)) ?? []),
        });
    }
  }
  return { course, modules, steps };
}
export async function catalog(filter: Record<string, unknown>) {
  return Course.aggregate([
    { $match: filter },
    {
      $lookup: {
        from: "reviews",
        localField: "_id",
        foreignField: "courseId",
        as: "ratings",
        pipeline: [{ $project: { rating: 1 } }],
      },
    },
    {
      $project: {
        name: 1,
        category: 1,
        img: 1,
        desc: 1,
        tags: 1,
        status: 1,
        topic: 1,
        authorId: 1,
        createdAt: 1,
        duration: 1,
        level: { $ifNull: ["$level", "Начальный"] },
        students: { $size: { $ifNull: ["$users", []] } },
        rating: { $avg: "$ratings.rating" },
        reviewCount: { $size: "$ratings" },
        lessonIds: {
          $reduce: {
            input: "$modules",
            initialValue: [],
            in: { $concatArrays: ["$$value", "$$this.steps._id"] },
          },
        },
      },
    },
    { $sort: { createdAt: -1, _id: -1 } },
  ]);
}
