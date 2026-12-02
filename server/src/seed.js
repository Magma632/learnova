import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Course, Enrollment, User } from "./models.js";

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
const sampleVideo = "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4";
const lesson = (name, secondTitle) => [{
  title: "Start here: " + name,
  summary: "A short welcome and a clear map of what you will build.",
  videoUrl: sampleVideo,
  durationSeconds: 83,
  isPreview: true
}, {
  title: secondTitle,
  summary: "Turn the core idea into a practical project you can show.",
  videoUrl: sampleVideo,
  durationSeconds: 128,
  isPreview: false
}];
const seeds = [
  {
    title: "Product Design Foundations", slug: "product-design-foundations",
    subtitle: "Turn good questions into clear, useful digital experiences.",
    description: "Learn a practical product design process from discovery to delivery. Map a user journey, sketch options, create a simple prototype, and explain your choices with confidence.",
    category: "Design", level: "Beginner", language: "English",
    thumbnailUrl: "https://images.unsplash.com/photo-1559028012-481c04fa702d?auto=format&fit=crop&w=1200&q=85",
    instructor: instructor.id, priceInPaise: 0,
    learningOutcomes: ["Run a focused user interview", "Map a clear end-to-end journey", "Prototype and test a core flow"],
    modules: [{ title: "Get the foundations", lessons: lesson("Product Design Foundations", "Build your first real example") }],
    status: "published", publishedAt: new Date()
  },
  {
    title: "React Interfaces That Feel Great", slug: "react-interfaces-that-feel-great",
    subtitle: "Build polished, accessible interfaces with reusable React patterns.",
    description: "A hands-on path through component design, state, forms, accessibility, and responsive layouts. Finish with a small product dashboard and reusable interface patterns.",
    category: "Development", level: "Intermediate", language: "English",
    thumbnailUrl: "https://images.unsplash.com/photo-1633356122544-f134324a6cee?auto=format&fit=crop&w=1200&q=85",
    instructor: instructor.id, priceInPaise: 149900,
    learningOutcomes: ["Structure reusable React components", "Manage forms and async state", "Ship accessible responsive layouts"],
    modules: [{ title: "The component toolkit", lessons: lesson("React Interfaces That Feel Great", "Build an accessible dashboard") }],
    status: "published", publishedAt: new Date()
  },
  {
    title: "Data Stories for Everyday Work", slug: "data-stories-for-everyday-work",
    subtitle: "Make numbers easier to understand, discuss, and act on.",
    description: "Choose the right chart, clean up the story, and make a concise recommendation. Use familiar work scenarios to practice turning raw observations into useful decisions.",
    category: "Business", level: "Beginner", language: "English",
    thumbnailUrl: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1200&q=85",
    instructor: instructor.id, priceInPaise: 89900,
    learningOutcomes: ["Select a chart for the question", "Write a clear takeaway", "Present a recommendation with context"],
    modules: [{ title: "From data to decision", lessons: lesson("Data Stories for Everyday Work", "Present a useful recommendation") }],
    status: "published", publishedAt: new Date()
  },
  {
    title: "A Calm Start to Personal Finance", slug: "calm-start-personal-finance",
    subtitle: "Build simple money habits around the life you have today.",
    description: "Understand cash flow, set a flexible budget, and create a realistic savings plan. This beginner-friendly course focuses on practical habits and everyday choices.",
    category: "Personal growth", level: "Beginner", language: "English",
    thumbnailUrl: "https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=1200&q=85",
    instructor: instructor.id, priceInPaise: 0,
    learningOutcomes: ["Make a simple monthly money map", "Choose a budget approach that fits", "Set a savings goal you can sustain"],
    modules: [{ title: "Build your money map", lessons: lesson("A Calm Start to Personal Finance", "Set one lasting savings goal") }],
    status: "published", publishedAt: new Date()
  }
];
for (const seed of seeds) {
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
