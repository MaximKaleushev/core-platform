import { Schema, model } from "mongoose";

const ReviewSchema = new Schema(
  {
    courseId: {
      type: Schema.Types.ObjectId,
      ref: "Course",
      required: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    rating: { type: Number, required: true },
    comment: String,
  },
  { timestamps: true },
);

ReviewSchema.index({ courseId: 1, userId: 1 });

export default model("Review", ReviewSchema);
