import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Course, Enrollment, User } from "./models.js";
import { sampleCourses } from "./sample-courses.js";

const dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(dirname, "../../.env") });
if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "true") {
  throw new Error("Demo seeding is disabled in production unless ALLOW_DEMO_SEED=true is explicitly set.");
}
const passwordHash = await bcrypt.hash("learnova123", 12);
await mongoose.connect(process.env.MONGO_URI || "mongodb://localhost:27017/learnova");
const instructor = await User.findOneAndUpdate(
  { email: "maya@learnova.local" },
  { $set: {
    name: "Maya Chen",
    email: "maya@learnova.local",
    passwordHash,
    role: "instructor",
    headline: "Product designer & educator",
    bio: "I help thoughtful teams make digital products clearer, kinder, and easier to use.",
    emailVerifiedAt: new Date()
  } },
  { upsert: true, new: true }
);
const student = await User.findOneAndUpdate(
  { email: "alex@learnova.local" },
  { $set: { name: "Alex Morgan", email: "alex@learnova.local", passwordHash, role: "student", emailVerifiedAt: new Date() } },
  { upsert: true, new: true }
);
for (const sample of sampleCourses) {
  const seed = { ...sample, instructor: instructor.id, publishedAt: new Date() };
  const course = await Course.findOneAndUpdate({ slug: seed.slug }, { $set: seed }, { upsert: true, new: true });
  if (course.priceInPaise === 0) {
    await Enrollment.findOneAndUpdate(
      { student: student.id, course: course.id },
      { $setOnInsert: { student: student.id, course: course.id, source: "seed" } },
      { upsert: true, new: true }
    );
  }
}
console.info("Seeded Learnova sample courses.");
console.info("Student: alex@learnova.local / learnova123");
console.info("Instructor: maya@learnova.local / learnova123");
await mongoose.disconnect();

