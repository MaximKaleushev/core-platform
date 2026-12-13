import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext } from "react";

export type Person = { _id: string; name: string; avatar?: string };
export type User = Person & {
  email: string;
  saved: string[];
  coursesProgress: {
    courseId: string;
    completed: string[];
    progress: number;
  }[];
};
export type Question = {
  question: string;
  multiple?: boolean;
  options: { answer: string; correct?: boolean }[];
};
export type Step = {
  _id?: string;
  stepName: string;
  stepType: "theory" | "test";
  content: { theory?: string; test?: Question[] };
};
export type Module = { _id?: string; moduleName: string; steps: Step[] };
export type Draft = {
  name: string;
  desc: string;
  category: string;
  tags: string[];
  img?: string;
  level: string;
  duration: number;
  status: boolean;
  modules: Module[];
  __v?: number;
};
export type Summary = Omit<Draft, "modules"> & {
  _id: string;
  authorId: string;
  topic?: string;
  lessonIds: string[];
  rating: number | null;
  reviewCount: number;
  students: number;
  createdAt: string;
};
export type Course = Summary & {
  modules: Module[];
  author: Person | null;
  reviews: {
    _id: string;
    userId: Person | null;
    rating: number;
    comment: string;
  }[];
};

export async function api<T>(
  url: string,
  method = "GET",
  data?: unknown,
): Promise<T> {
  const multipart = data instanceof FormData;
  const response = await fetch("/api" + url, {
    method,
    headers: multipart
      ? { "X-Core": "1" }
      : { "Content-Type": "application/json", "X-Core": "1" },
    body: multipart ? data : JSON.stringify(data),
  });
  const result = await response.json().catch(() => {
    throw new Error("Сервер недоступен. Повторите попытку.");
  });
  if (!response.ok)
    throw new Error(result.message || "Не удалось выполнить запрос");
  return result;
}
export function useLoad<T>(path: string) {
  const { user } = useAccount();
  const privateData = path.endsWith("/edit") || path === "/me/courses";
  return useQuery({
    queryKey: privateData ? [path, user?._id] : [path],
    queryFn: () => api<T>(path),
  });
}
export function useAction<T, R>(
  action: (arg: T) => Promise<R>,
  onSuccess?: (value: R) => void,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: async (value) => {
      await client.invalidateQueries();
      onSuccess?.(value);
    },
    onError: () => {
      void client.invalidateQueries({ queryKey: ["/me"] });
    },
  });
}
export const account = createContext<{
  user: User | null;
  login: (register?: boolean) => void;
}>({ user: null, login: () => {} });
export const useAccount = () => useContext(account);
export const categories = ["Frontend", "Backend", "Базы данных", "Инструменты"];
export const levels = ["Начальный", "Средний", "Продвинутый"];
export function progress(user: User | null, c: Summary) {
  const item = user?.coursesProgress.find((p) => p.courseId === c._id);
  const done = c.lessonIds.filter((id) => item?.completed.includes(id));
  return {
    enrolled: !!item,
    done,
    percent: c.lessonIds.length
      ? Math.floor((done.length * 100) / c.lessonIds.length)
      : 0,
    next: c.lessonIds.find((id) => !done.includes(id)),
  };
}
export async function upload(file?: File) {
  if (!file?.size) return;
  const data = new FormData();
  data.set("image", file);
  return api<string>("/images", "POST", data);
}
