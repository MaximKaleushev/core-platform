import { Schema, model } from "mongoose";

const text = { type: String, required: true } as const;
const question = new Schema({
  question: text,
  multiple: Boolean,
  // Previously options lived in TestAnswer. Newly edited quizzes are saved atomically with the course.
  variants: [{ type: Schema.Types.ObjectId, ref: "TestAnswer" }],
  options: [
    new Schema(
      { answer: text, correct: { type: Boolean, required: true } },
      { _id: false },
    ),
  ],
});
const step = new Schema({
  stepName: text,
  stepType: { type: String, enum: ["theory", "test"], required: true },
  content: {
    type: new Schema({ theory: String, test: [question] }, { _id: false }),
    default: () => ({}),
  },
});
const moduleSchema = new Schema({ moduleName: text, steps: [step] });
export const Course = model(
  "Course",
  new Schema(
    {
      name: text,
      desc: text,
      category: text,
      tags: [String],
      img: String,
      authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
      level: { type: String, default: "Начальный" },
      status: { type: Boolean, default: false, index: true },
      duration: { type: Number, default: 15 },
      modules: [moduleSchema],
      users: [{ type: Schema.Types.ObjectId, ref: "User" }],
      topic: String,
    },
    { timestamps: true, optimisticConcurrency: true },
  ),
);

export type CourseDocument = InstanceType<typeof Course>;
