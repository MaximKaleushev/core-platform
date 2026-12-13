import { Schema, model } from "mongoose";

const ref = {
  type: Schema.Types.ObjectId,
  ref: "Course",
  required: true,
} as const;
const progress = new Schema(
  {
    courseId: ref,
    progress: { type: Number, default: 0 },
    completed: [String],
  },
  { _id: false },
);

export const User = model(
  "User",
  new Schema(
    {
      email: { type: String, required: true, unique: true },
      password: { type: String, required: true, select: false },
      name: { type: String, required: true },
      avatar: String,
      coursesProgress: [progress],
      saved: [ref],
    },
    { timestamps: true, optimisticConcurrency: true },
  ),
);

export const Session = model(
  "Session",
  new Schema({
    digest: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    expires: { type: Date, required: true, expires: 0 },
  }),
);
