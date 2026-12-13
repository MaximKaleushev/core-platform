import { useState } from "react";
import { useNavigate, useParams, Link } from "react-router";
import Quill from "react-quill-new";
import "react-quill-new/dist/quill.snow.css";
import { Plus, Trash2 } from "lucide-react";
import {
  api,
  categories,
  levels,
  upload,
  useAction,
  useLoad,
  type Draft,
  type Step,
  type Question,
} from "./api";
import { Errors, Notice } from "./Common";

const empty: Draft = {
  name: "",
  desc: "",
  category: categories[0],
  level: levels[0],
  duration: 20,
  status: false,
  tags: [],
  modules: [],
};
const option = () => ({ answer: "", correct: false });
const question = () => ({ question: "", options: [option(), option()] });
const tools = {
  toolbar: [
    [{ header: [2, 3, false] }],
    ["bold", "italic", "underline", "strike"],
    [{ list: "ordered" }, { list: "bullet" }],
    ["link", "code-block", "clean"],
  ],
};
function Quiz({
  questions,
  change,
}: {
  questions: Question[];
  change: (qs: Question[]) => void;
}) {
  function update(i: number, patch: Partial<Question>) {
    change(questions.map((q, j) => (i === j ? { ...q, ...patch } : q)));
  }
  return (
    <div className="stack">
      {questions.map((q, i) => (
        <fieldset key={i}>
          <legend>Вопрос {i + 1}</legend>
          <input
            aria-label="Вопрос"
            required
            placeholder="Текст вопроса"
            value={q.question}
            onChange={(e) => update(i, { question: e.target.value })}
          />
          <p>Отметьте верные варианты галочками</p>
          {q.options.map((o, j) => {
            const edit = (patch: Partial<typeof o>) =>
              update(i, {
                options: q.options.map((v, k) =>
                  j === k ? { ...v, ...patch } : v,
                ),
              });
            return (
              <div key={j} className="flex option">
                <input
                  aria-label="Верный ответ"
                  type="checkbox"
                  checked={o.correct}
                  onChange={(e) => edit({ correct: e.target.checked })}
                />
                <input
                  aria-label={"Ответ " + (j + 1)}
                  required
                  placeholder="Вариант ответа"
                  value={o.answer}
                  onChange={(e) => edit({ answer: e.target.value })}
                />
                {q.options.length > 2 && (
                  <button
                    type="button"
                    aria-label="Удалить вариант"
                    onClick={() =>
                      update(i, {
                        options: q.options.filter((_, k) => k !== j),
                      })
                    }
                  >
                    <Trash2 />
                  </button>
                )}
              </div>
            );
          })}
          <div className="row">
            <button
              type="button"
              onClick={() => update(i, { options: [...q.options, option()] })}
            >
              + Вариант
            </button>
            <button
              type="button"
              onClick={() => change(questions.filter((_, j) => j !== i))}
            >
              Удалить вопрос
            </button>
          </div>
        </fieldset>
      ))}
      <button
        type="button"
        className="outline"
        onClick={() => change([...questions, question()])}
      >
        + Вопрос
      </button>
    </div>
  );
}
function Form({ initial, id }: { initial: Draft; id?: string }) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState(initial);
  const [tags, setTags] = useState(initial.tags.join(", "));
  const [file, setFile] = useState<File>();
  const patch = (data: Partial<Draft>) => setDraft({ ...draft, ...data });
  function modify(fn: (modules: Draft["modules"]) => void) {
    const modules = structuredClone(draft.modules);
    fn(modules);
    patch({ modules });
  }
  const save = useAction(
    async () => {
      const img = (await upload(file)) || draft.img || undefined;
      return api<{ _id: string }>(
        id ? "/course/" + id : "/course",
        id ? "PUT" : "POST",
        {
          ...draft,
          img,
          tags: tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
        },
      );
    },
    (c) => navigate(draft.status ? "/course/" + c._id + "/info" : "/profile"),
  );
  return (
    <main className="editor wide">
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="row">
          <h1>{id ? "Редактор курса" : "Новый курс"}</h1>
          <Link to="/profile">Отмена</Link>
        </div>
        <section className="panel stack">
          <label>
            Название курса
            <input
              required
              maxLength={100}
              value={draft.name}
              onChange={(e) => patch({ name: e.target.value })}
            />
          </label>
          <label>
            Описание
            <textarea
              required
              maxLength={2000}
              value={draft.desc}
              onChange={(e) => patch({ desc: e.target.value })}
            />
          </label>
          <div className="fields">
            <label>
              Направление
              <select
                value={draft.category}
                onChange={(e) => patch({ category: e.target.value })}
              >
                {[...new Set([...categories, draft.category])].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Уровень
              <select
                value={draft.level}
                onChange={(e) => patch({ level: e.target.value })}
              >
                {levels.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Длительность, мин
              <input
                type="number"
                min={1}
                required
                value={draft.duration || ""}
                onChange={(e) => patch({ duration: Number(e.target.value) })}
              />
            </label>
          </div>
          <label>
            Теги через запятую
            <input value={tags} onChange={(e) => setTags(e.target.value)} />
          </label>
          <label>
            Обложка · JPEG, PNG или WebP до 3 МБ
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setFile(e.target.files?.[0])}
            />
          </label>
        </section>
        {draft.modules.map((m, i) => {
          const add = (step: Step) => modify((ms) => ms[i].steps.push(step));
          return (
            <section className="panel stack" key={m._id || i}>
              <div className="row">
                <h2>Модуль {i + 1}</h2>
                <button
                  type="button"
                  onClick={() => {
                    if (confirm("Удалить модуль со всеми уроками?"))
                      modify((ms) => ms.splice(i, 1));
                  }}
                >
                  Удалить модуль
                </button>
              </div>
              <input
                required
                aria-label="Название модуля"
                placeholder="Название модуля"
                value={m.moduleName}
                onChange={(e) =>
                  modify((ms) => (ms[i].moduleName = e.target.value))
                }
              />
              {m.steps.map((s, j) => {
                const update = (patch: Partial<Step>) =>
                  modify((ms) => Object.assign(ms[i].steps[j], patch));
                return (
                  <div className="stack editstep" key={s._id || j}>
                    <div className="row">
                      <b>
                        {s.stepType === "test" ? "Тест" : "Теория"} · {j + 1}
                      </b>
                      <button
                        type="button"
                        aria-label="Удалить урок"
                        onClick={() => {
                          if (confirm("Удалить урок?"))
                            modify((ms) => ms[i].steps.splice(j, 1));
                        }}
                      >
                        <Trash2 />
                      </button>
                    </div>
                    <input
                      required
                      aria-label="Название урока"
                      value={s.stepName}
                      placeholder="Название урока"
                      onChange={(e) => update({ stepName: e.target.value })}
                    />
                    {s.stepType === "theory" ? (
                      <Quill
                        modules={tools}
                        value={s.content.theory || ""}
                        onChange={(theory, _, source) => {
                          if (source === "user")
                            update({ content: { theory } });
                        }}
                      />
                    ) : (
                      <Quiz
                        questions={s.content.test || []}
                        change={(test) => update({ content: { test } })}
                      />
                    )}
                  </div>
                );
              })}
              <div className="flex wrap">
                <button
                  type="button"
                  className="outline"
                  onClick={() =>
                    add({
                      stepName: "",
                      stepType: "theory",
                      content: { theory: "" },
                    })
                  }
                >
                  <Plus />
                  Теория
                </button>
                <button
                  type="button"
                  className="outline"
                  onClick={() =>
                    add({
                      stepName: "",
                      stepType: "test",
                      content: { test: [question()] },
                    })
                  }
                >
                  <Plus />
                  Тест
                </button>
              </div>
            </section>
          );
        })}
        <button
          type="button"
          className="outline"
          onClick={() => modify((ms) => ms.push({ moduleName: "", steps: [] }))}
        >
          <Plus />
          Добавить модуль
        </button>
        <div className="panel row">
          <label className="option">
            <input
              type="checkbox"
              checked={draft.status}
              onChange={(e) => patch({ status: e.target.checked })}
            />
            Опубликовать в каталоге
          </label>
          <button className="primary" disabled={save.isPending}>
            {draft.status ? "Опубликовать" : "Сохранить черновик"}
          </button>
        </div>
        <Errors error={save.error} />
      </form>
    </main>
  );
}
function Existing({ id }: { id: string }) {
  const { data, error } = useLoad<Draft>("/course/" + id + "/edit");
  return data ? (
    <Form initial={data} id={id} />
  ) : (
    <Notice title={error?.message || "Загрузка…"} />
  );
}
export default function Editor() {
  const { id } = useParams();
  return id ? <Existing id={id} /> : <Form initial={empty} />;
}
