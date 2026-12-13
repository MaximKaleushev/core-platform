import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router";
import {
  Bookmark,
  BookOpen,
  LayoutGrid,
  X,
  LogOut,
  SquarePen,
  Plus,
} from "lucide-react";
import {
  account,
  api,
  useAccount,
  useAction,
  useLoad,
  upload,
  type User,
  type Summary,
} from "./api";
import { Catalog, Cards } from "./Catalog";
import { CoursePage } from "./Course";
import { Notice, Errors } from "./Common";
const Editor = lazy(() => import("./Editor"));

function Auth({
  register,
  close,
  switchMode,
}: {
  register: boolean;
  close: () => void;
  switchMode: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const action = useAction(
    (form: FormData) =>
      api<User>(
        register ? "/auth/register" : "/auth/login",
        "POST",
        Object.fromEntries(form),
      ),
    close,
  );
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      aria-label={register ? "Регистрация" : "Вход"}
    >
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          action.mutate(new FormData(e.currentTarget));
        }}
      >
        <div className="row">
          <h2>{register ? "Регистрация" : "Вход в Core"}</h2>
          <button
            type="button"
            className="icon"
            aria-label="Закрыть"
            onClick={close}
          >
            <X />
          </button>
        </div>
        {register && (
          <label>
            Имя
            <input name="name" autoComplete="name" required maxLength={60} />
          </label>
        )}
        <label>
          Электронная почта
          <input type="email" name="email" autoComplete="email" required />
        </label>
        <label>
          Пароль
          <input
            type="password"
            name="password"
            autoComplete={register ? "new-password" : "current-password"}
            minLength={register ? 8 : 1}
            placeholder={register ? "Минимум 8 символов" : ""}
            required
          />
        </label>
        <Errors error={action.error} />
        <button className="primary" disabled={action.isPending}>
          {register ? "Зарегистрироваться" : "Войти"}
        </button>
        <button className="text" type="button" onClick={switchMode}>
          {register ? "Уже есть аккаунт? Войти" : "Создать аккаунт"}
        </button>
      </form>
    </dialog>
  );
}

function Profile({ user }: { user: User }) {
  const navigate = useNavigate();
  const courses = useLoad<Summary[]>("/me/courses");
  const save = useAction(async (form: FormData) => {
    const avatar = await upload(form.get("avatar") as File);
    return api("/me", "PATCH", {
      name: form.get("name"),
      avatar,
      password: form.get("password") || undefined,
      currentPassword: form.get("currentPassword"),
    });
  });
  const client = useQueryClient();
  const logout = useMutation({
    mutationFn: () => api("/auth/logout", "POST"),
    onSuccess: () => {
      client.removeQueries({ predicate: (q) => q.queryKey[0] !== "/me" });
      client.setQueryData(["/me"], null);
      navigate("/");
    },
  });
  return (
    <main className="stack wide">
      <div className="row">
        <h1>{user.name}</h1>
        <button className="outline" onClick={() => logout.mutate()}>
          <LogOut /> Выйти
        </button>
      </div>
      <p>{user.email}</p>
      <details className="panel">
        <summary>Настройки профиля</summary>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const f = e.currentTarget;
            save.mutate(new FormData(f), { onSuccess: () => f.reset() });
          }}
        >
          <label>
            Имя
            <input
              name="name"
              defaultValue={user.name}
              required
              maxLength={60}
            />
          </label>
          <label>
            Аватар · JPEG, PNG или WebP до 3 МБ
            <input
              name="avatar"
              type="file"
              accept="image/jpeg,image/png,image/webp"
            />
          </label>
          <label>
            Текущий пароль для смены пароля
            <input
              name="currentPassword"
              type="password"
              autoComplete="current-password"
            />
          </label>
          <label>
            Новый пароль
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
            />
          </label>
          <button className="primary" disabled={save.isPending}>
            Сохранить
          </button>
          {save.isSuccess && <span role="status">Изменения сохранены</span>}
        </form>
      </details>
      <Errors error={save.error || logout.error || courses.error} />
      <div className="row">
        <h2>Авторские курсы</h2>
        <Link className="primary" to="/course/create">
          <Plus />
          Создать курс
        </Link>
      </div>
      {courses.data?.map((c) => (
        <Link
          className="panel row"
          key={c._id}
          to={"/course/" + c._id + "/update"}
        >
          {c.name}
          <span className="flex">
            {c.status ? "Опубликован" : "Черновик"} <SquarePen />
          </span>
        </Link>
      ))}
      {!courses.data?.length && (
        <p>Здесь появятся созданные вами курсы и черновики.</p>
      )}
    </main>
  );
}
function Private({ children }: { children: ReactNode }) {
  const { user, login } = useAccount();
  return user ? (
    children
  ) : (
    <Notice
      title="Войдите в Core"
      description="Здесь можно сохранять курсы, следить за прогрессом и создавать свои уроки."
    >
      <button className="primary" onClick={() => login()}>
        Войти
      </button>
    </Notice>
  );
}
export default function App() {
  const { data: user, isPending, error } = useLoad<User | null>("/me");
  const [mode, setMode] = useState<null | "login" | "register">(null);
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  const login = (register = false) => setMode(register ? "register" : "login");
  if (isPending) return <Notice title="Загрузка…" />;
  if (error)
    return (
      <Notice title="Не удалось подключиться к Core">
        <button className="outline" onClick={() => location.reload()}>
          Повторить
        </button>
      </Notice>
    );
  return (
    <account.Provider value={{ user, login }}>
      <header>
        <div className="shell">
          <Link to="/" className="brand">
            <img src="/core.svg" alt="" />
            Core
          </Link>
          <nav>
            <NavLink
              to="/"
              className={pathname === "/catalog" ? "active" : undefined}
            >
              <LayoutGrid />
              Каталог
            </NavLink>
            <NavLink to="/learning">
              <BookOpen />
              Мои курсы
            </NavLink>
            <NavLink to="/saved">
              <Bookmark />
              Избранное
            </NavLink>
          </nav>
          <div className="actions">
            {user ? (
              <Link className="flex" to="/profile">
                <span className="avatar">
                  {user.avatar ? (
                    <img alt="" src={user.avatar} />
                  ) : (
                    user.name[0]
                  )}
                </span>
                <span className="username">{user.name}</span>
              </Link>
            ) : (
              <>
                <button className="text" onClick={() => login()}>
                  Войти
                </button>
                <button className="primary" onClick={() => login(true)}>
                  Регистрация
                </button>
              </>
            )}
          </div>
        </div>
      </header>
      {mode && (
        <Auth
          key={mode}
          register={mode === "register"}
          close={() => setMode(null)}
          switchMode={() => login(mode === "login")}
        />
      )}
      <Suspense fallback={<Notice title="Загрузка…" />}>
        <Routes>
          {["/", "/catalog"].map((path) => (
            <Route key={path} path={path} element={<Catalog />} />
          ))}
          <Route
            path="/saved"
            element={
              <Private>
                <Cards mode="saved" />
              </Private>
            }
          />
          <Route
            path="/learning"
            element={
              <Private>
                <Cards mode="learning" />
              </Private>
            }
          />
          <Route
            path="/profile"
            element={<Private>{user && <Profile user={user} />}</Private>}
          />
          <Route path="/course/:id/info" element={<CoursePage />} />
          <Route path="/course/:id/learn/:stepId" element={<CoursePage />} />
          {[
            "create",
            ":id/update",
            ":id/modules",
            ":id/modules/:moduleId/steps/:stepId/edit",
          ].map((path) => (
            <Route
              key={path}
              path={"/course/" + path}
              element={
                <Private>
                  <Editor />
                </Private>
              }
            />
          ))}
          <Route
            path="*"
            element={
              <Notice title="Страница не найдена">
                <Link className="primary" to="/">
                  В каталог
                </Link>
              </Notice>
            }
          />
        </Routes>
      </Suspense>
    </account.Provider>
  );
}
