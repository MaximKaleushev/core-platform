import { Router } from "express";
import { z } from "zod";
import { Course } from "../models/course.model";
import { User } from "../models/user.model";
import Review from "../models/review.model";
import { requireUser } from "./auth";
import { field, HttpError, objectId } from "../http";
import { catalog, edit, readCourse } from "../courses";

export const courses = Router();
courses.get("/courses", async (_req, res) => {
  res.json(await catalog({ status: true }));
});
courses.get("/me/courses", async (req, res) => {
  const user = await requireUser(req);
  res.json(await catalog({ authorId: user._id }));
});
courses.get("/course/:id", async (req, res) => {
  const { course, modules } = await readCourse(req.params.id);
  const [summary] = await catalog({ _id: course._id, status: true });
  const author = await User.findById(course.authorId).select("name avatar");
  const reviews = await Review.find({ courseId: course._id })
    .sort({ updatedAt: -1 })
    .populate("userId", "name avatar");
  res.json({
    ...summary,
    author,
    reviews,
    modules: modules.map((m) => ({
      ...m,
      steps: m.steps.map((s) => ({
        ...s,
        content: {
          theory: s.content.theory,
          test: s.content.test.map((q) => ({
            question: q.question,
            multiple: q.multiple,
            options: q.options.map(({ answer }) => ({ answer })),
          })),
        },
      })),
    })),
  });
});
courses.post("/course", async (req, res) => {
  const user = await requireUser(req);
  const course = new Course({ authorId: user._id });
  edit(course, req.body);
  await course.save();
  res.status(201).json({ _id: course.id });
});
courses.get("/course/:id/edit", async (req, res) => {
  const user = await requireUser(req);
  const { course, modules } = await readCourse(req.params.id, user.id);
  const { users, ...draft } = course.toObject();
  res.json({ ...draft, modules });
});
courses.put("/course/:id", async (req, res) => {
  const user = await requireUser(req);
  const { course } = await readCourse(req.params.id, user.id);
  edit(course, req.body);
  await course.save();
  res.json({ _id: course.id });
});
courses.put("/course/:id/bookmark", async (req, res) => {
  const user = await requireUser(req);
  const { saved } = z.object({ saved: z.boolean() }).parse(req.body);
  const id = objectId.parse(req.params.id);
  if (saved && !(await Course.exists({ _id: id, status: true })))
    throw new HttpError(404, "Курс недоступен");
  const updated = await User.findByIdAndUpdate(
    user._id,
    saved ? { $addToSet: { saved: id } } : { $pull: { saved: id } },
    { returnDocument: "after" },
  );
  res.json(updated?.saved);
});
courses.post("/course/:id/enroll", async (req, res) => {
  const user = await requireUser(req);
  const { course, steps } = await readCourse(req.params.id);
  if (!steps.length) throw new HttpError(400, "В курсе пока нет уроков");
  if (!user.coursesProgress.some((p) => p.courseId.equals(course._id))) {
    user.coursesProgress.push({ courseId: course._id });
    await user.save();
  }
  await Course.updateOne(
    { _id: course._id },
    { $addToSet: { users: user._id } },
    { timestamps: false },
  );
  res.json(user.coursesProgress);
});

courses.post("/course/:id/steps/:stepId", async (req, res) => {
  const user = await requireUser(req);
  const { course, steps } = await readCourse(req.params.id);
  const progress = user.coursesProgress.find((p) =>
    p.courseId.equals(course._id),
  );
  if (!progress) throw new HttpError(403, "Сначала запишитесь на курс");
  const step = steps.find((s) => String(s._id) === req.params.stepId);
  if (!step) throw new HttpError(404, "Урок не найден");
  if (step.stepType === "test") {
    const { answers } = z
      .object({
        answers: z
          .array(z.array(z.number().int().nonnegative()).max(12))
          .max(30),
      })
      .parse(req.body);
    const questions = step.content.test;
    const correct = questions.filter((q, i) => {
      const selected = new Set(answers[i]);
      const expected = q.options.flatMap((o, j) => (o.correct ? [j] : []));
      return (
        expected.length > 0 &&
        selected.size === expected.length &&
        expected.every((j) => selected.has(j))
      );
    }).length;
    if (
      !questions.length ||
      correct !== questions.length ||
      answers.length !== questions.length
    )
      return res.json({ passed: false, correct, total: questions.length });
  }
  const done = new Set([...progress.completed, String(step._id)]);
  progress.completed = steps
    .map((s) => String(s._id))
    .filter((id) => done.has(id));
  progress.progress = Math.floor(
    (100 * progress.completed.length) / steps.length,
  );
  await user.save();
  res.json({ passed: true, progress });
});

courses.put("/course/:id/review", async (req, res) => {
  const user = await requireUser(req);
  const { course, steps } = await readCourse(req.params.id);
  const progress = user.coursesProgress.find((p) =>
    p.courseId.equals(course._id),
  );
  if (
    course.authorId.equals(user._id) ||
    !steps.length ||
    !steps.every((s) => progress?.completed.includes(String(s._id)))
  )
    throw new HttpError(403, "Отзыв доступен выпускникам курса");
  const data = z
    .object({ rating: z.number().int().min(1).max(5), comment: field(1500) })
    .parse(req.body);
  await Review.findOneAndUpdate(
    { courseId: course._id, userId: user._id },
    data,
    { upsert: true },
  );
  res.json({ ok: true });
});
