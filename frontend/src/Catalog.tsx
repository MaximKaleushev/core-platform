import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  Search,
  LayoutGrid,
  Database,
  Braces,
  Server,
  CodeXml,
  Wrench,
  ChevronDown,
  ArrowDownWideNarrow,
  Plus,
  X,
} from "lucide-react";
import { categories, progress, useAccount, useLoad, type Summary } from "./api";
import { Meta, Notice, Save } from "./Common";

function Badge({ topic }: { topic: string }) {
  const tile: Record<string, string> = {
    js: "JS",
    ts: "TS",
    sql: "SQL",
    git: "Git",
    node: "Node",
    docker: ">_",
    mongo: "M",
    core: "</>",
  };
  return (
    <svg className="badge" viewBox="0 0 64 64" aria-hidden>
      {topic === "python" ? (
        [0, 180].map((angle) => (
          <g
            key={angle}
            transform={"rotate(" + angle + " 32 32)"}
            stroke="#132842"
            strokeWidth="2.5"
            strokeLinejoin="round"
          >
            <path
              fill={angle ? "#ffcf3d" : "#3275b1"}
              d="M17 19V10H20V7H25V5H39V7H44V10H47V27H44V30H40V32H24V34H20V37H17V46H10V44H7V40H5V25H7V21H10V19Z"
            />
            <path stroke="white" strokeWidth="3" d="M23 13h4" />
            <path d="M17 19H31" />
          </g>
        ))
      ) : topic === "react" ? (
        <g>
          {["#132544", "#70f4ff"].map((stroke, i) => (
            <g
              key={stroke}
              stroke={stroke}
              strokeWidth={i ? 3.5 : 7}
              fill="none"
            >
              {[0, 60, 120].map((a) => (
                <ellipse
                  key={a}
                  cx="32"
                  cy="32"
                  rx="29"
                  ry="11"
                  transform={"rotate(" + a + " 32 32)"}
                />
              ))}
            </g>
          ))}
          <circle
            cx="32"
            cy="32"
            r="6"
            strokeWidth="2.5"
            stroke="#132544"
            fill="#70f4ff"
          />
        </g>
      ) : (
        <g>
          <path
            fill={
              topic === "js"
                ? "#ffdf31"
                : topic === "git"
                  ? "#ff673a"
                  : topic === "mongo" || topic === "node"
                    ? "#48c37f"
                    : "#327ad4"
            }
            stroke="#142439"
            strokeWidth="2.6"
            d="M10 5H54V9H58V55H54V59H10V55H6V9H10Z"
          />
          <path
            d="M10 12V9H54"
            fill="none"
            stroke="#ffffff99"
            strokeWidth="3"
          />
          <text
            x="32"
            y={topic === "js" || topic === "ts" ? 50 : 40}
            fontSize={
              topic === "js" || topic === "ts" ? 32 : topic === "node" ? 18 : 22
            }
            letterSpacing="-1.5"
            textAnchor="middle"
            fill={topic === "js" ? "#171f28" : "white"}
            fontWeight="1000"
            fontFamily="Arial,sans-serif"
          >
            {tile[topic] || "</>"}
          </text>
        </g>
      )}
    </svg>
  );
}
function Card({ course: c }: { course: Summary }) {
  const { user } = useAccount();
  const { percent, enrolled } = progress(user, c);
  return (
    <article className="card">
      <div className="cover">
        <img
          className={c.img ? "" : "pixel"}
          src={c.img || "/" + (c.topic || "core") + ".png"}
          alt=""
        />
        {!c.img && <Badge topic={c.topic || "core"} />}
      </div>
      <Save course={c} />
      <div className="cardbody">
        <div className="flex small">
          <span className="category">{c.category}</span>
          <span className="level">
            <i
              className={
                c.level === "Начальный"
                  ? "begin"
                  : c.level === "Средний"
                    ? "mid"
                    : ""
              }
            >
              <b />
              <b />
              <b />
            </i>
            {c.level}
          </span>
        </div>
        <h2>
          <Link to={"/course/" + c._id + "/info"}>{c.name}</Link>
        </h2>
        <p>{c.desc}</p>
        <Meta course={c} />
        {enrolled && (
          <div className="flex small">
            <progress max="100" value={percent} />
            {percent}%
          </div>
        )}
      </div>
    </article>
  );
}
const filters = [LayoutGrid, CodeXml, Server, Database, Wrench];
export function Catalog() {
  const [params, setParams] = useSearchParams();
  const input = useRef<HTMLInputElement>(null);
  const search = params.get("q") || "";
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        e.key === "/" &&
        !document.querySelector("dialog") &&
        document.activeElement !== input.current
      ) {
        e.preventDefault();
        input.current?.focus();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    setParams(next, { replace: key === "q" });
  }
  const { data = [], error, isPending } = useLoad<Summary[]>("/courses");
  const sort = params.get("sort") || "popular";
  const category = params.get("category") || "";
  const query = search.trim().toLowerCase();
  const items = data.filter(
    (c) =>
      (!category || category === c.category) &&
      [c.name, c.category, ...c.tags, c.desc]
        .join(" ")
        .toLowerCase()
        .includes(query),
  );
  if (sort === "popular") items.sort((a, b) => b.students - a.students);
  if (sort === "rating")
    items.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  if (sort === "short") items.sort((a, b) => a.duration - b.duration);
  const limit = 9 * Math.max(1, Number(params.get("page")) || 1);
  return (
    <main>
      <section className="hero">
        <h1>Каталог курсов</h1>
        <p>Изучайте технологии в своём темпе</p>
        <div className="search">
          <Search />
          <input
            ref={input}
            aria-label="Поиск курсов"
            placeholder="Поиск по названию или технологии"
            value={search}
            onChange={(e) => update("q", e.target.value)}
          />
          {search ? (
            <button aria-label="Очистить поиск" onClick={() => update("q", "")}>
              <X />
            </button>
          ) : (
            <kbd>/</kbd>
          )}
        </div>
      </section>
      <div className="toolbar">
        <div className="chips">
          {[
            "",
            ...new Set([...categories, ...data.map((c) => c.category)]),
          ].map((name, i) => {
            const Icon = filters[i] || Braces;
            return (
              <button
                key={name}
                aria-pressed={name === category}
                onClick={() => update("category", name)}
              >
                <Icon />
                {name || "Все курсы"}
              </button>
            );
          })}
        </div>
        <label className="sort">
          <ArrowDownWideNarrow />
          <select
            aria-label="Сортировка"
            value={sort}
            onChange={(e) => update("sort", e.target.value)}
          >
            <option value="popular">По популярности</option>
            <option value="new">Сначала новые</option>
            <option value="rating">По рейтингу</option>
            <option value="short">Сначала короткие</option>
          </select>
          <ChevronDown />
        </label>
      </div>
      {isPending ? (
        <Notice title="Загружаем курсы…" />
      ) : error ? (
        <Notice title={error.message} />
      ) : items.length ? (
        <div className="grid">
          {items.slice(0, limit).map((c) => (
            <Card course={c} key={c._id} />
          ))}
        </div>
      ) : (
        <Notice
          title="Курсов не найдено"
          description="Измените запрос или выберите другое направление."
        >
          <button className="outline" onClick={() => setParams({})}>
            Сбросить фильтры
          </button>
        </Notice>
      )}
      {limit < items.length && (
        <button
          className="outline more"
          onClick={() =>
            setParams({
              ...Object.fromEntries(params),
              page: String(limit / 9 + 1),
            })
          }
        >
          Показать ещё
        </button>
      )}
    </main>
  );
}
export function Cards({ mode }: { mode: "learning" | "saved" }) {
  const { user } = useAccount();
  const { data = [], isPending, error } = useLoad<Summary[]>("/courses");
  const learning = mode === "learning";
  const [completed, setCompleted] = useState(false);
  const items = data.filter((c) =>
    learning
      ? progress(user, c).enrolled &&
        (progress(user, c).percent === 100) === completed
      : user?.saved.includes(c._id),
  );
  return (
    <main className="stack wide">
      <div className="row">
        <h1>{learning ? "Мои курсы" : "Избранное"}</h1>
        {learning && (
          <Link className="outline" to="/course/create">
            <Plus />
            Создать курс
          </Link>
        )}
      </div>
      {learning && (
        <div className="chips">
          <button aria-pressed={!completed} onClick={() => setCompleted(false)}>
            В процессе
          </button>
          <button aria-pressed={completed} onClick={() => setCompleted(true)}>
            Завершённые
          </button>
        </div>
      )}
      {isPending || error ? (
        <Notice title={error?.message || "Загрузка…"} />
      ) : items.length ? (
        <div className="grid">
          {items.map((c) => (
            <Card key={c._id} course={c} />
          ))}
        </div>
      ) : (
        <Notice
          title={
            learning
              ? completed
                ? "Пока нет пройденных курсов"
                : "Начните первый курс"
              : "Здесь появятся ваши закладки"
          }
        >
          <Link className="primary" to="/">
            Перейти в каталог
          </Link>
        </Notice>
      )}
    </main>
  );
}
