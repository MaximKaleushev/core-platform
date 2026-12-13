import "dotenv/config";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { Course } from "./models/course.model";
import { User } from "./models/user.model";
import { courseInput } from "./courses";

type Lesson = [
  title: string,
  explanation: string,
  code: string,
  question: string,
  right: string,
  wrong: string,
  other: string,
];
type Intro = [
  topic: string,
  name: string,
  category: string,
  description: string,
  first: Lesson,
  second: Lesson,
];

const intros: Intro[] = [
  [
    "python",
    "Основы Python",
    "Backend",
    "Напишите первую программу, научитесь работать с переменными, списками и циклами.",
    [
      "Переменные и строки",
      "Переменная связывает имя со значением. Кавычки обозначают строку, а числа без кавычек можно складывать. В f-строке выражения внутри фигурных скобок вычисляются до вывода. Попробуйте увеличить значение count и предскажите результат.",
      'count = 3\nprint(f"Книг: {count + 1}")  # Книг: 4',
      'Что выведет print("2" + "3")?',
      "23",
      "5",
      "Ошибку",
    ],
    [
      "Списки и циклы",
      "Список хранит упорядоченные элементы. Нумерация начинается с нуля. Цикл for по очереди подставляет каждый элемент в переменную price. Отступ определяет, какие строки выполняются в цикле. Проследите за total после каждого прохода.",
      "prices = [5, 8, 2]\ntotal = 0\nfor price in prices:\n    total += price\nprint(total)  # 15",
      "Чему равно prices[1] в примере?",
      "8",
      "5",
      "2",
    ],
  ],
  [
    "js",
    "JavaScript с нуля",
    "Frontend",
    "Изучите функции и методы массивов на примере корзины магазина.",
    [
      "Константы и функции",
      "Объявите через const значение, которое не планируете переназначать. Стрелочная функция принимает параметры слева от стрелки и возвращает результат выражения справа. Для блока в фигурных скобках нужен явный return.",
      "const price = 120;\nconst cost = count => price * count;\nconsole.log(cost(3)); // 360",
      "Что вернёт cost(2)?",
      "240",
      "1202",
      "120",
    ],
    [
      "Преобразование массива",
      "Метод map вызывает функцию для каждого элемента и возвращает новый массив. Если нужны только подходящие значения, используйте filter. Методы можно соединять в цепочки. В примере мы выбираем чётные количества и вычисляем стоимость.",
      "const counts = [1, 2, 4];\nconst sums = counts.filter(n => n % 2 === 0)\n  .map(n => n * 120); // [240, 480]",
      "Что вернёт [1, 3].map(n => n + 2)?",
      "[3, 5]",
      "[1, 3, 2]",
      "6",
    ],
  ],
  [
    "react",
    "React на практике",
    "Frontend",
    "Создайте компонент с кнопкой и обновляйте счётчик по клику.",
    [
      "Компоненты и свойства",
      "Компонент React — функция с именем на заглавную букву. Она принимает объект свойств и возвращает разметку JSX. Фигурные скобки в JSX позволяют подставить выражение. Попробуйте передать другое имя в компонент.",
      'function Hello({ name }) {\n  return <h2>Привет, {name}!</h2>;\n}\n<Hello name="Мир" />',
      "Откуда Hello получает name?",
      "Из свойств компонента",
      "Из имени функции",
      "Из локального хранилища",
    ],
    [
      "Состояние и события",
      "Вызовите useState на верхнем уровне компонента. Он возвращает значение текущего рендера и функцию обновления. Передавайте в onClick функцию, которую React вызовет по клику. Когда новое значение зависит от предыдущего, удобно передать функцию обновления.",
      'import { useState } from "react";\nfunction Likes() {\n  const [n, setN] = useState(0);\n  return <button onClick={() => setN(x => x + 1)}>{n}</button>;\n}',
      "Что покажет кнопка после двух кликов?",
      "2",
      "0",
      "1",
    ],
  ],
  [
    "sql",
    "SQL для анализа данных",
    "Базы данных",
    "Выберите нужные строки, сгруппируйте заказы и посчитайте выручку в SQL.",
    [
      "Выборка строк",
      "В SELECT перечислите столбцы, а в FROM укажите таблицу. WHERE фильтрует строки до сортировки. Оператор DESC помещает большие значения в начало. Измените порог и подумайте, попадёт ли в выборку заказ ровно на 500.",
      "SELECT id, amount FROM orders\nWHERE amount >= 500\nORDER BY amount DESC;",
      "Как исключить заказ на 500 и выбрать только более дорогие?",
      "amount > 500",
      "amount >= 500",
      "amount <> 500",
    ],
    [
      "Группировка",
      "GROUP BY объединяет одинаковые значения в группы. SUM вычисляет сумму по каждой группе. HAVING отбирает группы после вычисления сумм, поэтому здесь можно проверить итоговую выручку.",
      "SELECT city, SUM(amount) AS revenue\nFROM orders GROUP BY city\nHAVING SUM(amount) > 1000;",
      "Что произойдёт с городом, где два заказа по 600?",
      "Одна строка с 1200",
      "Две строки по 600",
      "Город не попадёт в выборку",
    ],
  ],
  [
    "git",
    "Git и командная работа",
    "Инструменты",
    "Освойте базовый цикл работы с Git от выбора изменений до слияния веток.",
    [
      "Индекс и коммит",
      "Git хранит историю снимков проекта. Команда add помещает текущую версию файла в индекс. Проверьте подготовленные изменения через diff --staged перед созданием коммита. Если продолжите править файл после add, новые правки останутся за пределами индекса.",
      'git status\ngit add README.md\ngit diff --staged\ngit commit -m "Describe setup"',
      "Что сохранит git commit без флага -a?",
      "Содержимое индекса",
      "Все локальные правки",
      "Только новые файлы",
    ],
    [
      "Ветки",
      "Ветка указывает на коммит. Создайте отдельную ветку для своей задачи и сделайте там коммит. Вернитесь в main, чтобы объединить истории. Если обе ветки меняли одну строку по-разному, потребуется разрешить конфликт.",
      "git switch -c docs\n# внесите правки и сделайте коммит\ngit switch main\ngit merge docs",
      "В какую ветку попадут изменения docs в примере?",
      "main",
      "В новую ветку merge",
      "Только в docs",
    ],
  ],
  [
    "ts",
    "Типы в TypeScript",
    "Frontend",
    "Опишите модель данных и научитесь сужать типы без лишних утверждений.",
    [
      "Объекты и параметры",
      "Псевдоним type даёт имя форме объекта. Знак вопроса делает свойство необязательным. При строгой проверке типов чтение такого свойства может вернуть undefined, поэтому задайте запасной вариант через ??.",
      "type Item = { title: string; price?: number };\nfunction priceOf(item: Item): number {\n  return item.price ?? 0;\n}",
      'Что вернёт priceOf({ title: "Чай" })?',
      "0",
      "undefined",
      "Ошибку типов",
    ],
    [
      "Объединения",
      "Знак | разрешает несколько типов. Проверка typeof сужает объединение внутри ветки. После раннего возврата TypeScript знает, что осталось только число. Вызовите функцию со строкой и с числом.",
      'function label(id: string | number) {\n  if (typeof id === "string") return id.trim();\n  return id.toFixed(0);\n}',
      "Какой тип у id в последней строке return?",
      "number",
      "string",
      "never",
    ],
  ],
  [
    "node",
    "Сервер на Node.js",
    "Backend",
    "Создайте локальный HTTP-сервер и настройте ответы для разных маршрутов.",
    [
      "Первый запрос",
      "Модуль node:http входит в Node.js. Сохраните пример в server.mjs и выполните node server.mjs. Откройте в браузере адрес http://127.0.0.1:4000. Обработчик выполнится для каждого запроса, а end завершит ответ.",
      'import { createServer } from "node:http";\ncreateServer((req, res) => {\n  res.end("Hello");\n}).listen(4000, "127.0.0.1");',
      "Что завершает ответ?",
      "res.end()",
      "createServer()",
      "listen()",
    ],
    [
      "Маршруты",
      "Замените тело обработчика на код ниже. Свойство url содержит путь с параметрами запроса. Для точного сравнения пути используйте pathname. Ответ JSON сопровождайте подходящим Content-Type.",
      'const { pathname } = new URL(req.url, "http://localhost");\nif (pathname !== "/books") {\n  res.statusCode = 404;\n  return res.end();\n}\nres.setHeader("Content-Type", "application/json");\nres.end(JSON.stringify(["Core"]));',
      "Какой статус получит запрос /authors?",
      "404",
      "200",
      "500",
    ],
  ],
  [
    "docker",
    "Знакомство с Docker",
    "Инструменты",
    "Соберите образ статической страницы и запустите её в локальном контейнере.",
    [
      "Сборка образа",
      "Образ содержит файлы и инструкции для запуска. Создайте index.html и рядом Dockerfile из примера. Базовый образ nginx уже настроен на раздачу файлов. Точка в команде сборки задаёт текущую папку как контекст.",
      "FROM nginx:alpine\nCOPY index.html /usr/share/nginx/html/index.html\n# В терминале: docker build -t page .",
      "Какое имя получит образ?",
      "page",
      "index.html",
      "alpine",
    ],
    [
      "Публикация порта",
      "Контейнер запускается из образа. Параметр -p связывает локальный порт с портом процесса в контейнере. Адрес 127.0.0.1 ограничивает доступ этой машиной. Откройте страницу в браузере и остановите процесс через Ctrl+C.",
      "docker run --rm -p 127.0.0.1:9000:80 page",
      "На каком порту открыть страницу на компьютере?",
      "9000",
      "80",
      "443",
    ],
  ],
  [
    "mongo",
    "MongoDB в примерах",
    "Базы данных",
    "Научитесь выбирать документы и аккуратно обновлять отдельные поля.",
    [
      "Документы",
      "В MongoDB данные сгруппированы в коллекции документов. В mongosh выберите учебную базу командой use sandbox. Добавьте книгу, затем найдите все книги с количеством страниц больше 100. Условие $gt означает строгое сравнение.",
      'db.books.insertOne({ title: "Core", pages: 120 })\ndb.books.find({ pages: { $gt: 100 } })',
      "Попадёт ли книга ровно со 100 страницами в выборку?",
      "Нет",
      "Да",
      "Только первая",
    ],
    [
      "Изменение поля",
      "Первый аргумент updateOne выбирает документ, второй описывает изменение. Оператор $set меняет указанные поля, сохраняя остальные. При нескольких совпадениях изменится только один документ. Для точного выбора фильтруйте по _id.",
      'db.books.updateOne(\n  { title: "Core" },\n  { $set: { pages: 130 } }\n)',
      "Что произойдёт с title после изменения pages?",
      "Останется Core",
      "Будет удалено",
      "Станет 130",
    ],
  ],
];
function escapeCode(source: string) {
  return source
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
export async function seed() {
  const author = await User.findOneAndUpdate(
    { email: "editor@core.invalid" },
    {
      $setOnInsert: {
        name: "Команда Core",
        password: randomBytes(32).toString("hex"),
      },
    },
    { upsert: true, returnDocument: "after" },
  );
  for (const [index, [topic, name, category, desc, ...lessons]] of [...intros]
    .reverse()
    .entries()) {
    const steps = lessons.map(([stepName, text, code]) => ({
      stepName,
      stepType: "theory",
      content: {
        theory:
          "<p>" + text + "</p><pre><code>" + escapeCode(code) + "</code></pre>",
      },
    }));
    const test = lessons.map(([, , , question, right, wrong, other], i) => {
      const choices = [wrong, other];
      choices.splice((index + i) % 3, 0, right);
      return {
        question,
        options: choices.map((answer) => ({
          answer,
          correct: answer === right,
        })),
      };
    });
    const data = courseInput.parse({
      name,
      category,
      desc,
      status: true,
      tags: [topic],
      level: ["react", "ts", "node"].includes(topic) ? "Средний" : "Начальный",
      duration: [15, 20, 25][index % 3],
      modules: [
        {
          moduleName: "Первые шаги",
          steps: [
            ...steps,
            { stepName: "Проверьте себя", stepType: "test", content: { test } },
          ],
        },
      ],
    });
    await Course.updateOne(
      { topic, authorId: author._id },
      {
        $setOnInsert: { ...data, createdAt: new Date(), updatedAt: new Date() },
      },
      { upsert: true, timestamps: false },
    );
  }
}
if (require.main === module) {
  const url = process.env.MONGO_URL;
  if (!url) throw new Error("Для явного импорта укажите MONGO_URL");
  mongoose
    .connect(url)
    .then(seed)
    .finally(() => mongoose.disconnect());
}
