import mongoose from "mongoose";
const { Schema, model } = mongoose;

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 90 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ["student", "instructor"], default: "student" },
  avatarUrl: { type: String, default: "" },
  headline: { type: String, default: "" },
  bio: { type: String, default: "" },
  emailVerifiedAt: { type: Date, default: null },
  verificationTokenHash: { type: String, default: null, select: false },
  verificationExpiresAt: { type: Date, default: null, select: false },
  verificationOtpHash: { type: String, default: null, select: false },
  verificationOtpExpiresAt: { type: Date, default: null, select: false },
  verificationOtpSentAt: { type: Date, default: null, select: false },
  verificationOtpAttempts: { type: Number, default: 0, select: false },
  loginOtpHash: { type: String, default: null, select: false },
  loginOtpExpiresAt: { type: Date, default: null, select: false },
  loginOtpSentAt: { type: Date, default: null, select: false },
  loginOtpAttempts: { type: Number, default: 0, select: false },
  loginOtpChallengeHash: { type: String, default: null, select: false },
  loginOtpChallengeExpiresAt: { type: Date, default: null, select: false },
  resetTokenHash: { type: String, default: null, select: false },
  resetExpiresAt: { type: Date, default: null, select: false }
}, { timestamps: true });

const lessonSchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  summary: { type: String, default: "", maxlength: 500 },
  videoUrl: { type: String, required: true },
  durationSeconds: { type: Number, default: 0, min: 0 },
  isPreview: { type: Boolean, default: false }
});
const moduleSchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  lessons: { type: [lessonSchema], default: [] }
});
const courseSchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, unique: true, lowercase: true, index: true },
  subtitle: { type: String, required: true, maxlength: 180 },
  description: { type: String, required: true, maxlength: 6000 },
  category: { type: String, required: true, index: true },
  level: { type: String, enum: ["Beginner", "Intermediate", "Advanced", "All levels"], default: "Beginner" },
  language: { type: String, default: "English" },
  thumbnailUrl: { type: String, default: "" },
  instructor: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  priceInPaise: { type: Number, required: true, min: 0 },
  learningOutcomes: { type: [String], default: [] },
  modules: { type: [moduleSchema], default: [] },
  status: { type: String, enum: ["draft", "published"], default: "draft", index: true },
  publishedAt: { type: Date, default: null }
}, { timestamps: true });
courseSchema.index({ title: "text", subtitle: "text", description: "text", category: "text" });

const enrollmentSchema = new Schema({
  student: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  course: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  source: { type: String, enum: ["free", "razorpay", "seed"], default: "free" },
  completedLessons: { type: [String], default: [] },
  lastLessonId: { type: String, default: "" },
  watchTimeByLesson: { type: Map, of: Number, default: {} },
  enrolledAt: { type: Date, default: Date.now }
}, { timestamps: true });
enrollmentSchema.index({ student: 1, course: 1 }, { unique: true });

const paymentSchema = new Schema({
  student: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  course: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  orderId: { type: String, required: true, unique: true },
  paymentId: { type: String, default: "" },
  amountInPaise: { type: Number, required: true },
  status: { type: String, enum: ["created", "paid", "failed"], default: "created", index: true }
}, { timestamps: true });

const reviewSchema = new Schema({
  student: { type: Schema.Types.ObjectId, ref: "User", required: true },
  course: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, required: true, trim: true, maxlength: 1200 }
}, { timestamps: true });
reviewSchema.index({ student: 1, course: 1 }, { unique: true });

export const User = model("User", userSchema);
export const Course = model("Course", courseSchema);
export const Enrollment = model("Enrollment", enrollmentSchema);
export const Payment = model("Payment", paymentSchema);
export const Review = model("Review", reviewSchema);

