import type { ReactNode } from "react";
import { Bookmark, BookOpen, Clock3, Star } from "lucide-react";
import { api, useAccount, useAction, type Summary } from "./api";

export function Errors({ error }: { error?: Error | null }) {
  return error ? (
    <p className="error" role="alert">
      {error.message}
    </p>
  ) : null;
}
export function Notice({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <section className="notice stack">
      <img width={48} src="/core.svg" alt="" />
      <h2>{title}</h2>
      {description && <p>{description}</p>}
      {children}
    </section>
  );
}
export function Save({ course }: { course: Summary }) {
  const { user, login } = useAccount();
  const saved = !!user?.saved.includes(course._id);
  const action = useAction(() =>
    api("/course/" + course._id + "/bookmark", "PUT", { saved: !saved }),
  );
  return (
    <>
      <button
        aria-pressed={saved}
        className="save icon"
        aria-label={
          (saved ? "Убрать из избранного: " : "В избранное: ") + course.name
        }
        disabled={action.isPending}
        onClick={() => (user ? action.mutate() : login())}
      >
        <Bookmark fill={saved ? "currentColor" : "none"} />
      </button>
      <Errors error={action.error} />
    </>
  );
}
export function Meta({ course: c }: { course: Summary }) {
  const count = c.lessonIds.length;
  const word =
    count % 100 >= 11 && count % 100 <= 14
      ? "уроков"
      : count % 10 === 1
        ? "урок"
        : count % 10 > 1 && count % 10 < 5
          ? "урока"
          : "уроков";
  return (
    <div className="meta">
      <span>
        <BookOpen />
        {count} {word}
      </span>
      <span>
        <Clock3 />
        {c.duration} мин
      </span>
      {!!c.rating && (
        <span>
          <Star fill="#ffc65b" />
          {c.rating.toFixed(1)} ({c.reviewCount})
        </span>
      )}
    </div>
  );
}
