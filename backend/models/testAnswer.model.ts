import { Schema, model } from "mongoose";
export const TestAnswer = model(
  "TestAnswer",
  new Schema({
    answer: { type: String, required: true },
    correct: { type: Boolean, required: true },
    questionId: String,
  }),
);
