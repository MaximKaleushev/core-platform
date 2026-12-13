import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ListChecks,
  Star,
} from "lucide-react";
import {
  api,
  progress,
  useAccount,
  useAction,
  useLoad,
  type Course,
  type Step,
} from "./api";
import { Errors, Meta, Notice, Save } from "./Common";

function Reviews({
  course: c,
  finished,
}: {
  course: Course;
  finished: boolean;
}) {
  const { user } = useAccount();
  const own = c.reviews.find((r) => r.userId?._id === user?._id);
  const save = useAction((data: FormData) =>
    api("/course/" + c._id + "/review", "PUT", {
      comment: data.get("comment"),
      rating: Number(data.get("rating")),
    }),
  );
  return (
    <section className="panel stack">
      <h2>Отзывы ({c.reviews.length})</h2>
      {finished && user?._id !== c.authorId ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(new FormData(e.currentTarget));
          }}
        >
          <label>
            Ваша оценка
            <select name="rating" defaultValue={own?.rating || 5}>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} из 5
                </option>
              ))}
            </select>
          </label>
          <label>
            Отзыв
            <textarea
              required
              maxLength={1500}
              name="comment"
              defaultValue={own?.comment}
              placeholder="Что оказалось полезным?"
            />
          </label>
          <button className="outline" disabled={save.isPending}>
            {own ? "Обновить отзыв" : "Оставить отзыв"}
          </button>
          <Errors error={save.error} />
          {save.isSuccess && <span role="status">Отзыв сохранён</span>}
        </form>
      ) : (
        !c.reviews.length && (
          <p>Оставить отзыв можно после прохождения курса.</p>
        )
      )}
      {c.reviews.map((r) => (
        <div key={r._id}>
          <b className="flex">
            {r.userId?.name || "Ученик"} <Star fill="#ffca55" />
            {r.rating}
          </b>
          <p>{r.comment}</p>
        </div>
      ))}
    </section>
  );
}

function Lesson({ course: c, step }: { course: Course; step: Step }) {
  const { user } = useAccount();
  const [answers, setAnswers] = useState<number[][]>([]);
  const info = progress(user, c);
  const test = step.stepType === "test";
  const questions = step.content.test || [];
  const url = "/course/" + c._id;
  const submit = useAction(() =>
    api<{ passed: boolean; correct: number; total: number }>(
      url + "/steps/" + step._id,
      "POST",
      { answers },
    ),
  );
  const done = info.done.includes(step._id!);
  const later = c.lessonIds.slice(c.lessonIds.indexOf(step._id!) + 1);
  const next =
    later.find((id) => !info.done.includes(id)) || info.next || later[0];
  return (
    <section className="panel stack lesson">
      <span className="flex small">
        {test ? <ListChecks /> : <BookOpen />}Урок{" "}
        {c.lessonIds.indexOf(step._id!) + 1} из {c.lessonIds.length}
      </span>
      <h1>{step.stepName}</h1>
      {test ? (
        questions.map((q, i) => (
          <fieldset key={i} disabled={submit.isPending}>
            <legend>
              {i + 1}. {q.question}
            </legend>
            {q.multiple && <p>Выберите все подходящие варианты</p>}
            {q.options.map((o, j) => (
              <label className="option" key={j}>
                <input
                  type={q.multiple ? "checkbox" : "radio"}
                  name={"q" + i}
                  checked={answers[i]?.includes(j) || false}
                  onChange={(e) => {
                    const updated = [...answers],
                      prev = updated[i] || [];
                    updated[i] = !q.multiple
                      ? [j]
                      : e.target.checked
                        ? [...prev, j]
                        : prev.filter((n) => n !== j);
                    setAnswers(updated);
                    submit.reset();
                  }}
                />
                {o.answer}
              </label>
            ))}
          </fieldset>
        ))
      ) : (
        <div
          className="theory"
          dangerouslySetInnerHTML={{ __html: step.content.theory || "" }}
        />
      )}
      <Errors error={submit.error} />
      {submit.data && !submit.data.passed && (
        <p role="status" className="error">
          Верно {submit.data.correct} из {submit.data.total}. Проверьте ответы и
          попробуйте ещё раз.
        </p>
      )}
      {done && (
        <b className="flex success" role="status">
          <CheckCircle2 />
          {info.percent === 100
            ? "Курс пройден!"
            : test
              ? "Тест пройден"
              : "Урок пройден"}
        </b>
      )}
      <div className="flex wrap">
        {(!done || test) && !submit.data?.passed && (
          <button
            className={done ? "outline" : "primary"}
            disabled={
              submit.isPending ||
              (test && questions.some((_, i) => !answers[i]?.length))
            }
            onClick={() => submit.mutate()}
          >
            {test ? "Проверить ответы" : "Завершить урок"}
          </button>
        )}
        {done && (
          <Link
            className="primary"
            to={next ? url + "/learn/" + next : url + "/info"}
          >
            {next ? "Следующий урок" : "К итогам курса"}
            <ArrowRight />
          </Link>
        )}
      </div>
    </section>
  );
}
export function CoursePage() {
  const { id, stepId } = useParams();
  const url = "/course/" + id;
  const { data: c, error } = useLoad<Course>(url);
  const { user, login } = useAccount();
  const navigate = useNavigate();
  const start = useAction(
    () => api(url + "/enroll", "POST"),
    () => navigate(url + "/learn/" + c?.lessonIds[0]),
  );
  if (!c)
    return (
      <Notice title={error?.message || "Загрузка…"}>
        <Link to="/">В каталог</Link>
      </Notice>
    );
  const { enrolled, percent, done, next } = progress(user, c);
  const step = c.modules.flatMap((m) => m.steps).find((s) => s._id === stepId);
  const studying = step && enrolled;
  const open = () =>
    !user
      ? login()
      : enrolled
        ? navigate(url + "/learn/" + (next || c.lessonIds[0]))
        : start.mutate();
  return (
    <main className="stack wide">
      <Link className="flex back" to={studying ? url + "/info" : "/"}>
        <ArrowLeft />
        {studying ? c.name : "Каталог курсов"}
      </Link>
      <div className="split">
        <div className="stack">
          {studying ? (
            <Lesson key={stepId} step={step} course={c} />
          ) : (
            <>
              <section className="panel intro stack">
                <Save course={c} />
                <span className="small">
                  {c.category} · {c.level}
                </span>
                <h1>{c.name}</h1>
                <p>{c.desc}</p>
                <Meta course={c} />
                <span className="flex">
                  {c.author?.avatar && (
                    <img className="avatar" alt="" src={c.author.avatar} />
                  )}
                  Автор курса · {c.author?.name || "Core"}
                </span>
                {percent === 100 && (
                  <b className="success">Поздравляем! Вы прошли курс.</b>
                )}
                <div className="flex wrap">
                  <button
                    disabled={start.isPending || !c.lessonIds.length}
                    className="primary"
                    onClick={open}
                  >
                    {!enrolled
                      ? "Начать курс"
                      : percent === 100
                        ? "Повторить курс"
                        : "Продолжить"}
                    <ArrowRight />
                  </button>
                  {user?._id === c.authorId && (
                    <Link className="outline" to={url + "/update"}>
                      Редактировать
                    </Link>
                  )}
                </div>
                <Errors error={start.error} />
              </section>
              <Reviews course={c} finished={percent === 100} />
            </>
          )}
        </div>
        <aside className="panel stack">
          <h2>Программа курса</h2>
          {enrolled && (
            <div className="flex">
              <progress max="100" value={percent} />
              {percent}%
            </div>
          )}
          {c.modules.map((m, i) => (
            <div key={m._id} className="stack">
              <b>
                {i + 1}. {m.moduleName}
              </b>
              {m.steps.map((s) => {
                const title = (
                  <>
                    {done.includes(s._id!) ? (
                      <CheckCircle2 className="success" />
                    ) : s.stepType === "test" ? (
                      <ListChecks />
                    ) : (
                      <BookOpen />
                    )}
                    {s.stepName}
                  </>
                );
                return enrolled ? (
                  <Link
                    key={s._id}
                    className={
                      "flex step " + (s._id === stepId ? "current" : "")
                    }
                    to={url + "/learn/" + s._id}
                  >
                    {title}
                  </Link>
                ) : (
                  <span className="flex small" key={s._id}>
                    {title}
                  </span>
                );
              })}
            </div>
          ))}
        </aside>
      </div>
    </main>
  );
}
