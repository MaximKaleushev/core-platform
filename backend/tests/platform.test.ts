import { previewSettings } from "../preview";
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import type { Server } from "node:http";
import { app } from "../app";
import { seed } from "../seed";
import { Course } from "../models/course.model";
import { TestAnswer } from "../models/testAnswer.model";
import { localMongo } from "../local";

let db: Awaited<ReturnType<typeof localMongo>>;
let server: Server;
let base: string;
before(async () => {
  db = await localMongo();
  await mongoose.connect(db.getUri("core_tests"));
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const address = server.address();
  assert(address && typeof address !== "string");
  base = "http://127.0.0.1:" + address.port + "/api";
});
after(async () => {
  server?.close();
  await mongoose.disconnect();
  await db?.stop();
});
function client() {
  let cookie = "";
  return async (path: string, method = "GET", data?: unknown, status = 200) => {
    const response = await fetch(base + path, {
      method,
      headers: { "X-Core": "1", "Content-Type": "application/json", cookie },
      body: JSON.stringify(data),
    });
    const setCookie = response.headers.get("set-cookie");
    if (setCookie) cookie = setCookie.split(";")[0];
    const body = await response.json();
    assert.equal(
      response.status,
      status,
      method + " " + path + " " + JSON.stringify(body),
    );
    return body;
  };
}
const author = client(),
  student = client(),
  guest = client();
const credentials = {
  name: "Ученик",
  email: "student@example.org",
  password: "abcdefgh",
};
const course = {
  name: "Сложение",
  category: "Backend",
  level: "Начальный",
  duration: 10,
  desc: "Пример",
  status: false,
  tags: ["Python"],
  modules: [
    {
      moduleName: "Числа",
      steps: [
        {
          stepName: "Пример",
          stepType: "theory",
          content: { theory: "<p>2 + 2</p><script>bad()</script>" },
        },
        {
          stepName: "Проверка",
          stepType: "test",
          content: {
            test: [
              {
                question: "Выберите чётные",
                options: [2, 3, 4].map((n) => ({
                  answer: String(n),
                  correct: n % 2 === 0,
                })),
              },
            ],
          },
        },
      ],
    },
  ],
};
test("Seed can be repeated and every intro has a complete program", async () => {
  await seed();
  await seed();
  const rows = await guest("/courses");
  assert.equal(rows.length, 9);
  for (const summary of rows) {
    assert.equal(summary.lessonIds.length, 3);
    const page = await guest("/course/" + summary._id);
    assert.equal(page.modules[0].steps[2].content.test.length, 2);
    assert.doesNotMatch(JSON.stringify(page), /correct|password|email/);
  }
});
test("Sessions, author rights, publication, grading, progress and reviews", async () => {
  const user = await student("/auth/register", "POST", credentials);
  assert(!("password" in user));
  await author("/auth/register", "POST", {
    ...credentials,
    email: "author@example.org",
  });
  await guest(
    "/auth/register",
    "POST",
    { ...credentials, password: "short" },
    400,
  );
  await guest("/auth/register", "POST", credentials, 409);
  await guest("/course", "POST", course, 401);
  await author(
    "/course",
    "POST",
    { ...course, status: true, modules: [] },
    400,
  );
  const { _id } = await author("/course", "POST", course, 201);
  const path = "/course/" + _id;
  await guest(path, "GET", undefined, 404);
  await student(path + "/edit", "GET", undefined, 404);
  await student(path, "PUT", course, 404);
  assert.equal((await author("/me/courses")).length, 1);
  const draft = await author(path + "/edit");
  assert.equal(draft.modules[0].steps[0].content.theory, "<p>2 + 2</p>");
  await author(path, "PUT", { ...draft, status: true });
  await author(path, "PUT", draft, 409);
  const page = await student(path);
  assert.doesNotMatch(JSON.stringify(page), /correct|password|email/);
  const [theory, quiz] = page.lessonIds.map(
    (id: string) => path + "/steps/" + id,
  );
  await student(theory, "POST", {}, 403);
  await student(path + "/bookmark", "PUT", { saved: true });
  assert.deepEqual((await student("/me")).saved, [_id]);
  await student(path + "/enroll", "POST");
  assert.equal((await student(path + "/enroll", "POST")).length, 1);
  assert.equal((await student(theory, "POST", {})).progress.progress, 50);
  assert.equal((await student(theory, "POST", {})).progress.progress, 50);
  await student(path + "/review", "PUT", { rating: 5, comment: "Курс" }, 403);
  for (const answers of [[[0]], [[0, 1, 2]], [[0, 0]], [[1, 2]]]) {
    assert.equal((await student(quiz, "POST", { answers })).passed, false);
  }
  assert.equal((await student("/me")).coursesProgress[0].progress, 50);
  assert.equal(
    (await student(quiz, "POST", { answers: [[2, 0]] })).progress.progress,
    100,
  );
  for (const rating of [3, 5])
    await student(path + "/review", "PUT", { rating, comment: "Курс" });
  const reviewed = await guest(path);
  assert.equal(reviewed.rating, 5);
  assert.equal(reviewed.reviews.length, 1);
  assert.doesNotMatch(JSON.stringify(reviewed), /correct|password|email/);
  await student(
    "/me",
    "PATCH",
    { name: "Иван", password: "anotherpass", currentPassword: "wrong" },
    400,
  );
  await student("/me", "PATCH", {
    name: "Иван",
    password: "anotherpass",
    currentPassword: credentials.password,
  });
  await student("/auth/logout", "POST");
  assert.equal(await student("/me"), null);
  await student("/auth/login", "POST", credentials, 401);
  const again = await student("/auth/login", "POST", {
    ...credentials,
    password: "anotherpass",
  });
  assert.equal(again.name, "Иван");
  assert.equal(again.coursesProgress[0].progress, 100);
});
test("Legacy TestAnswer references are resolved only for the owner and grading", async () => {
  const legacy = client();
  const user = await legacy("/auth/register", "POST", {
    ...credentials,
    email: "legacy@example.org",
  });
  const variants = await TestAnswer.create([
    { answer: "yes", correct: true },
    { answer: "no", correct: false },
  ]);
  const doc = await Course.create({
    ...course,
    status: true,
    authorId: user._id,
    modules: [
      {
        moduleName: "Quiz",
        steps: [
          {
            stepName: "Test",
            stepType: "test",
            content: {
              test: [
                { question: "Ready?", variants: variants.map((v) => v._id) },
              ],
            },
          },
        ],
      },
    ],
  });
  const path = "/course/" + doc.id;
  const page = await guest(path);
  assert.deepEqual(page.modules[0].steps[0].content.test[0].options, [
    { answer: "yes" },
    { answer: "no" },
  ]);
  const draft = await legacy(path + "/edit");
  assert.equal(
    draft.modules[0].steps[0].content.test[0].options[0].correct,
    true,
  );
  await legacy(path, "PUT", draft);
  await legacy(path + "/enroll", "POST");
  assert.equal(
    (
      await legacy(path + "/steps/" + page.lessonIds[0], "POST", {
        answers: [[0]],
      })
    ).passed,
    true,
  );
});

test("Only a configured HTTPS parent can embed the preview", () => {
  const standard = previewSettings();
  assert.equal(standard.frameAncestors, "'self'");
  assert.equal(standard.cookieOptions.sameSite, "lax");
  assert.equal(standard.cookieOptions.partitioned, false);

  const embedded = previewSettings("https://chatgpt.com");
  assert.equal(embedded.frameAncestors, "'self' https://chatgpt.com");
  assert.deepEqual(embedded.cookieOptions, {
    sameSite: "none",
    httpOnly: true,
    partitioned: true,
    secure: true,
  });
  for (const invalid of [
    "http://example.org",
    "https://*.example.org",
    "https://example.org/path",
    "https://example.org; script-src *",
  ]) {
    assert.throws(() => previewSettings(invalid));
  }
});
