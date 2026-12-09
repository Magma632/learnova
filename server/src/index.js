import dotenv from "dotenv";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import multer from "multer";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import Razorpay from "razorpay";
import { v2 as cloudinary } from "cloudinary";
import { z } from "zod";
import { Course, Enrollment, Payment, Review, User } from "./models.js";
import { hashEmailOtp, hashSecret, makeEmailOtp, makeSecret, optionalAuth, publicUser, requireAuth, requireRole, setAuthCookie } from "./auth.js";
import { isMailConfigured, sendActionEmail, sendEmailOtp } from "./mail.js";
import { sampleCourses } from "./sample-courses.js";

const app = express();
const dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(dirname, "../../.env") });
const webDist = path.resolve(dirname, "../../client/dist");
const PORT = Number(process.env.PORT || 4000);
const allowedOrigin = process.env.WEB_ORIGIN || "http://localhost:5173";
const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const safeSlug = (value) => value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90);
const toRupees = (paise) => Number((Number(paise || 0) / 100).toFixed(2));

app.set("trust proxy", 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" }, contentSecurityPolicy: false }));
app.use(cors({ origin: allowedOrigin, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use(morgan("tiny"));

function asCourseCard(course) {
  return {
    id: course.id,
    title: course.title,
    slug: course.slug,
    subtitle: course.subtitle,
    category: course.category,
    level: course.level,
    thumbnailUrl: course.thumbnailUrl,
    priceInPaise: course.priceInPaise,
    instructor: course.instructor && typeof course.instructor === "object" ? {
      id: course.instructor.id,
      name: course.instructor.name,
      headline: course.instructor.headline
    } : course.instructor,
    lessonCount: (course.modules || []).reduce((total, unit) => total + unit.lessons.length, 0),
    modules: course.modules || []
  };
}

const registerSchema = z.object({
  name: z.string().trim().min(2).max(90),
  email: z.string().trim().email().max(180),
  password: z.string().min(8).max(100),
  role: z.enum(["student", "instructor"]).default("student")
});
const courseSchema = z.object({
  title: z.string().trim().min(4).max(120),
  subtitle: z.string().trim().min(8).max(180),
  description: z.string().trim().min(20).max(6000),
  category: z.string().trim().min(2).max(60),
  level: z.enum(["Beginner", "Intermediate", "Advanced", "All levels"]),
  language: z.string().trim().max(50).default("English"),
  thumbnailUrl: z.string().trim().url().or(z.literal("")).default(""),
  priceInPaise: z.number().int().min(0).max(100000000),
  learningOutcomes: z.array(z.string().trim().min(2).max(160)).max(12).default([]),
  modules: z.array(z.object({
    title: z.string().trim().min(2).max(120),
    lessons: z.array(z.object({
      title: z.string().trim().min(2).max(120),
      summary: z.string().trim().max(500).default(""),
      videoUrl: z.string().trim().url(),
      durationSeconds: z.number().int().min(0).default(0),
      isPreview: z.boolean().default(false)
    })).min(1)
  })).min(1)
});

function razorpayClient() {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) return null;
  return new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
}
async function sendAccountLink(to, subject, action, token) {
  const origin = process.env.APP_ORIGIN || process.env.WEB_ORIGIN || "http://localhost:5173";
  const route = action === "verify your email" ? "verify-email" : "reset-password";
  const url = origin + "/" + route + "?token=" + encodeURIComponent(token);
  await sendActionEmail({ to, subject, url, action });
  return process.env.NODE_ENV === "production" ? {} : { developmentLink: url };
}

const OTP_LIFETIME_MS = 10 * 60 * 1000;
const OTP_RESEND_DELAY_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
function otpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}
function otpFields(purpose) {
  return purpose === "login"
    ? { hash: "loginOtpHash", expires: "loginOtpExpiresAt", sent: "loginOtpSentAt", attempts: "loginOtpAttempts" }
    : { hash: "verificationOtpHash", expires: "verificationOtpExpiresAt", sent: "verificationOtpSentAt", attempts: "verificationOtpAttempts" };
}
async function issueOtp(user, purpose) {
  const fields = otpFields(purpose);
  const now = Date.now();
  const lastSent = user[fields.sent]?.getTime?.() || 0;
  if (lastSent && now - lastSent < OTP_RESEND_DELAY_MS) {
    throw otpError("Please wait a minute before requesting another code.", 429);
  }
  const code = makeEmailOtp();
  user[fields.hash] = hashEmailOtp(user.email, code);
  user[fields.expires] = new Date(now + OTP_LIFETIME_MS);
  user[fields.sent] = new Date(now);
  user[fields.attempts] = 0;
  await user.save();
  try {
    const delivery = await sendEmailOtp({ to: user.email, code, purpose, name: user.name });
    return { message: purpose === "login" ? "We sent a sign-in code to your email." : "We sent a verification code to your email.", ...delivery };
  } catch (error) {
    user[fields.hash] = null;
    user[fields.expires] = null;
    user[fields.sent] = null;
    user[fields.attempts] = 0;
    await user.save();
    throw error;
  }
}
async function issueLoginOtp(user) {
  const lastSent = user.loginOtpSentAt?.getTime?.() || 0;
  if (lastSent && Date.now() - lastSent < OTP_RESEND_DELAY_MS) {
    throw otpError("Please wait a minute before requesting another code.", 429);
  }
  const challengeToken = makeSecret();
  user.loginOtpChallengeHash = hashSecret(challengeToken);
  user.loginOtpChallengeExpiresAt = new Date(Date.now() + OTP_LIFETIME_MS);
  await user.save();
  try {
    const delivery = await issueOtp(user, "login");
    return { ...delivery, challengeToken };
  } catch (error) {
    user.loginOtpChallengeHash = null;
    user.loginOtpChallengeExpiresAt = null;
    await user.save();
    throw error;
  }
}
async function findOtpUser(email, purpose) {
  const fields = otpFields(purpose);
  return User.findOne({ email: email.toLowerCase() }).select("+" + fields.hash + " +" + fields.expires + " +" + fields.sent + " +" + fields.attempts);
}
async function verifyOtp(email, code, purpose) {
  const fields = otpFields(purpose);
  const user = await findOtpUser(email, purpose);
  if (!user || !user[fields.hash] || !user[fields.expires] || user[fields.expires] <= new Date()) {
    throw otpError("That code is invalid or has expired. Request a new one and try again.", 400);
  }
  if (user[fields.attempts] >= OTP_MAX_ATTEMPTS) {
    throw otpError("Too many incorrect attempts. Request a new code to continue.", 429);
  }
  const expected = hashEmailOtp(user.email, code);
  const expectedBuffer = Buffer.from(expected, "hex");
  const actualBuffer = Buffer.from(user[fields.hash], "hex");
  if (expectedBuffer.length !== actualBuffer.length || !crypto.timingSafeEqual(expectedBuffer, actualBuffer)) {
    user[fields.attempts] = Number(user[fields.attempts] || 0) + 1;
    await user.save();
    throw otpError("That code does not match. Check the email and try again.", 400);
  }
  user[fields.hash] = null;
  user[fields.expires] = null;
  user[fields.sent] = null;
  user[fields.attempts] = 0;
  if (purpose === "verify-email") user.emailVerifiedAt = new Date();
  else {
    user.loginOtpChallengeHash = null;
    user.loginOtpChallengeExpiresAt = null;
  }
  await user.save();
  return user;
}

const sampleInstructorEmail = "learnova-samples@learnova.local";
let sampleCourseSeedPromise;
async function ensureSampleCourses() {
  if (process.env.SEED_SAMPLE_COURSES === "false") return;
  const slugs = sampleCourses.map((course) => course.slug);
  if (await Course.countDocuments({ slug: { $in: slugs } }) === slugs.length) return;
  if (!sampleCourseSeedPromise) {
    sampleCourseSeedPromise = (async () => {
      let instructor = await User.findOne({ email: sampleInstructorEmail });
      if (!instructor) {
        const passwordHash = await bcrypt.hash(makeSecret(), 12);
        try {
          instructor = await User.create({
            name: "Learnova Studio",
            email: sampleInstructorEmail,
            passwordHash,
            role: "instructor",
            emailVerifiedAt: new Date(),
            headline: "A few thoughtful starting points",
            bio: "Sample courses that show how Learnova works."
          });
        } catch (error) {
          if (error?.code !== 11000) throw error;
          instructor = await User.findOne({ email: sampleInstructorEmail });
        }
      }
      for (const sample of sampleCourses) {
        try {
          await Course.findOneAndUpdate(
            { slug: sample.slug },
            { $setOnInsert: { ...sample, instructor: instructor.id, publishedAt: new Date() } },
            { upsert: true, new: true }
          );
        } catch (error) {
          if (error?.code !== 11000) throw error;
        }
      }
    })().finally(() => { sampleCourseSeedPromise = undefined; });
  }
  await sampleCourseSeedPromise;
}

app.get("/api/health", (req, res) => res.json({ ok: true, service: "learnova-api" }));

app.post("/api/auth/register", asyncRoute(async (req, res) => {
  const input = registerSchema.parse(req.body);
  const email = input.email.toLowerCase();
  if (process.env.NODE_ENV === "production" && !isMailConfigured()) {
    return res.status(503).json({ message: "Email verification is temporarily unavailable. The site owner needs to configure email delivery." });
  }
  const existing = await User.findOne({ email }).select("+passwordHash +verificationOtpHash +verificationOtpExpiresAt +verificationOtpSentAt +verificationOtpAttempts");
  if (existing) {
    if (!existing.emailVerifiedAt && await bcrypt.compare(input.password, existing.passwordHash)) {
      const delivery = await issueOtp(existing, "verify-email");
      return res.json({ requiresOtp: true, purpose: "verify-email", ...delivery });
    }
    return res.status(409).json({ message: "An account already exists for this email. Try signing in instead." });
  }
  const user = await User.create({
    name: input.name,
    email,
    passwordHash: await bcrypt.hash(input.password, 12),
    role: input.role
  });
  try {
    const delivery = await issueOtp(user, "verify-email");
    return res.status(201).json({ requiresOtp: true, purpose: "verify-email", ...delivery });
  } catch (error) {
    await User.deleteOne({ _id: user._id });
    throw error;
  }
}));

app.post("/api/auth/verify-email", asyncRoute(async (req, res) => {
  if (typeof req.body.token === "string") {
    const token = z.string().min(20).parse(req.body.token);
    const linkedUser = await User.findOne({
      verificationTokenHash: hashSecret(token),
      verificationExpiresAt: { $gt: new Date() }
    }).select("+verificationTokenHash +verificationExpiresAt");
    if (!linkedUser) return res.status(400).json({ message: "That verification link is invalid or expired." });
    linkedUser.emailVerifiedAt = new Date();
    linkedUser.verificationTokenHash = null;
    linkedUser.verificationExpiresAt = null;
    await linkedUser.save();
    setAuthCookie(res, linkedUser);
    return res.json({ message: "Email verified. Welcome to Learnova.", user: publicUser(linkedUser) });
  }
  const input = z.object({ email: z.string().trim().email().max(180), code: z.string().regex(/^\d{6}$/) }).parse(req.body);
  const user = await verifyOtp(input.email, input.code, "verify-email");
  await user.save();
  setAuthCookie(res, user);
  res.json({ message: "Email verified. Welcome to Learnova.", user: publicUser(user) });
}));

app.post("/api/auth/login", asyncRoute(async (req, res) => {
  const input = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(req.body);
  const user = await User.findOne({ email: input.email.toLowerCase() }).select("+passwordHash +verificationOtpHash +verificationOtpExpiresAt +verificationOtpSentAt +verificationOtpAttempts +loginOtpHash +loginOtpExpiresAt +loginOtpSentAt +loginOtpAttempts");
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) return res.status(401).json({ message: "Email or password is incorrect." });
  if (!user.emailVerifiedAt) {
    const delivery = await issueOtp(user, "verify-email");
    return res.json({ requiresOtp: true, purpose: "verify-email", ...delivery });
  }
  if (process.env.LOGIN_OTP_ENABLED === "true") {
    const delivery = await issueLoginOtp(user);
    return res.json({ requiresOtp: true, purpose: "login", ...delivery });
  }
  setAuthCookie(res, user);
  res.json({ user: publicUser(user) });
}));

app.post("/api/auth/verify-login", asyncRoute(async (req, res) => {
  const input = z.object({ email: z.string().trim().email().max(180), code: z.string().regex(/^\d{6}$/), challengeToken: z.string().min(40).max(100) }).parse(req.body);
  const challengeUser = await User.findOne({ email: input.email.toLowerCase() }).select("+loginOtpChallengeHash +loginOtpChallengeExpiresAt");
  if (!challengeUser?.loginOtpChallengeHash || !challengeUser.loginOtpChallengeExpiresAt || challengeUser.loginOtpChallengeExpiresAt <= new Date()) {
    return res.status(400).json({ message: "That sign-in request has expired. Please start again." });
  }
  const expectedChallenge = Buffer.from(hashSecret(input.challengeToken), "hex");
  const storedChallenge = Buffer.from(challengeUser.loginOtpChallengeHash, "hex");
  if (expectedChallenge.length !== storedChallenge.length || !crypto.timingSafeEqual(expectedChallenge, storedChallenge)) {
    return res.status(400).json({ message: "That sign-in request has expired. Please start again." });
  }
  const user = await verifyOtp(input.email, input.code, "login");
  if (!user.emailVerifiedAt) return res.status(403).json({ message: "Verify your email before signing in." });
  setAuthCookie(res, user);
  res.json({ message: "You’re signed in.", user: publicUser(user) });
}));

app.post("/api/auth/resend-code", asyncRoute(async (req, res) => {
  const input = z.object({ email: z.string().trim().email().max(180), purpose: z.enum(["verify-email", "login"]).default("verify-email"), challengeToken: z.string().min(40).max(100).optional() }).parse(req.body);
  const user = await User.findOne({ email: input.email.toLowerCase() }).select("+verificationOtpHash +verificationOtpExpiresAt +verificationOtpSentAt +verificationOtpAttempts +loginOtpHash +loginOtpExpiresAt +loginOtpSentAt +loginOtpAttempts +loginOtpChallengeHash +loginOtpChallengeExpiresAt");
  if (!user) return res.json({ message: "If the account can receive a code, a new one will be sent." });
  if (input.purpose === "verify-email" && !user.emailVerifiedAt) {
    const delivery = await issueOtp(user, "verify-email");
    return res.json({ ...delivery, message: "If the account can receive a code, a new one will be sent." });
  }
  if (input.purpose === "login" && user.emailVerifiedAt && process.env.LOGIN_OTP_ENABLED === "true") {
    if (!input.challengeToken || !user.loginOtpChallengeHash || !user.loginOtpChallengeExpiresAt || user.loginOtpChallengeExpiresAt <= new Date()) {
      return res.status(400).json({ message: "That sign-in request has expired. Please start again." });
    }
    const expectedChallenge = Buffer.from(hashSecret(input.challengeToken), "hex");
    const storedChallenge = Buffer.from(user.loginOtpChallengeHash, "hex");
    if (expectedChallenge.length !== storedChallenge.length || !crypto.timingSafeEqual(expectedChallenge, storedChallenge)) {
      return res.status(400).json({ message: "That sign-in request has expired. Please start again." });
    }
    const delivery = await issueOtp(user, "login");
    return res.json({ message: delivery.message, ...delivery });
  }
  res.json({ message: "If the account can receive a code, a new one will be sent." });
}));

app.get("/api/auth/me", requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));
app.post("/api/auth/logout", (req, res) => {
  res.clearCookie("learnova_token", { path: "/", sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  res.json({ message: "Signed out." });
});
app.post("/api/auth/forgot-password", asyncRoute(async (req, res) => {
  const email = z.string().email().parse(req.body.email).toLowerCase();
  const user = await User.findOne({ email });
  if (!user) return res.json({ message: "If that account exists, a reset link has been sent." });
  const token = makeSecret();
  user.resetTokenHash = hashSecret(token);
  user.resetExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
  await user.save();
  const delivery = await sendAccountLink(email, "Reset your Learnova password", "reset your password", token);
  res.json({ message: "If that account exists, a reset link has been sent.", ...delivery });
}));
app.post("/api/auth/reset-password", asyncRoute(async (req, res) => {
  const input = z.object({ token: z.string().min(20), password: z.string().min(8).max(100) }).parse(req.body);
  const user = await User.findOne({
    resetTokenHash: hashSecret(input.token),
    resetExpiresAt: { $gt: new Date() }
  }).select("+resetTokenHash +resetExpiresAt +passwordHash");
  if (!user) return res.status(400).json({ message: "That reset link is invalid or expired." });
  user.passwordHash = await bcrypt.hash(input.password, 12);
  user.resetTokenHash = null;
  user.resetExpiresAt = null;
  await user.save();
  res.json({ message: "Password updated. You can sign in now." });
}));

app.get("/api/courses", asyncRoute(async (req, res) => {
  await ensureSampleCourses();
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 48);
  const filter = { status: "published" };
  if (req.query.category && req.query.category !== "All") filter.category = String(req.query.category);
  if (req.query.level && req.query.level !== "All levels") filter.level = String(req.query.level);
  if (req.query.q) filter.$text = { $search: String(req.query.q).slice(0, 100) };
  const sort = req.query.sort === "price-low" ? { priceInPaise: 1 } : req.query.sort === "popular" ? { createdAt: -1 } : { publishedAt: -1, createdAt: -1 };
  const [courses, total] = await Promise.all([
    Course.find(filter).populate("instructor", "name headline").sort(sort).skip((page - 1) * limit).limit(limit),
    Course.countDocuments(filter)
  ]);
  res.json({ courses: courses.map(asCourseCard), page, pages: Math.ceil(total / limit), total });
}));

app.get("/api/courses/:slug", optionalAuth, asyncRoute(async (req, res) => {
  const course = await Course.findOne({ slug: req.params.slug, status: "published" }).populate("instructor", "name headline bio avatarUrl");
  if (!course) return res.status(404).json({ message: "Course not found." });
  const [reviews, reviewAgg, enrollmentCount] = await Promise.all([
    Review.find({ course: course.id }).populate("student", "name avatarUrl").sort({ createdAt: -1 }).limit(20),
    Review.aggregate([{ $match: { course: course._id } }, { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } }]),
    Enrollment.countDocuments({ course: course.id })
  ]);
  const enrolled = req.user ? Boolean(await Enrollment.exists({ student: req.user.id, course: course.id })) : false;
  const modules = course.modules.map(unit => ({
    id: unit.id,
    title: unit.title,
    lessons: unit.lessons.map(lesson => ({
      id: lesson.id,
      title: lesson.title,
      summary: lesson.summary,
      durationSeconds: lesson.durationSeconds,
      isPreview: lesson.isPreview,
      ...(enrolled || lesson.isPreview ? { videoUrl: lesson.videoUrl } : {})
    }))
  }));
  res.json({
    course: { ...asCourseCard(course), description: course.description, language: course.language, learningOutcomes: course.learningOutcomes, modules },
    instructor: course.instructor,
    enrolled,
    enrollmentCount,
    ratingAverage: reviewAgg[0]?.average || 0,
    reviewCount: reviewAgg[0]?.count || 0,
    reviews
  });
}));

app.post("/api/courses", requireAuth, requireRole("instructor"), asyncRoute(async (req, res) => {
  const input = courseSchema.parse(req.body);
  let slug = safeSlug(input.title);
  if (await Course.exists({ slug })) slug += "-" + crypto.randomBytes(3).toString("hex");
  const course = await Course.create({ ...input, slug, instructor: req.user.id });
  res.status(201).json({ course: asCourseCard(course) });
}));
app.patch("/api/courses/:id", requireAuth, requireRole("instructor"), asyncRoute(async (req, res) => {
  const course = await Course.findOne({ _id: req.params.id, instructor: req.user.id });
  if (!course) return res.status(404).json({ message: "Course not found." });
  if (course.status === "published") return res.status(409).json({ message: "Published courses cannot be edited in this starter. Create a new course version instead." });
  const input = courseSchema.partial().parse(req.body);
  Object.assign(course, input);
  await course.save();
  res.json({ course: asCourseCard(course) });
}));
app.post("/api/courses/:id/publish", requireAuth, requireRole("instructor"), asyncRoute(async (req, res) => {
  const course = await Course.findOne({ _id: req.params.id, instructor: req.user.id });
  if (!course) return res.status(404).json({ message: "Course not found." });
  if (!course.modules.length || !course.modules.some(unit => unit.lessons.length)) return res.status(400).json({ message: "Add at least one lesson before publishing." });
  course.status = "published";
  course.publishedAt = new Date();
  await course.save();
  res.json({ course: asCourseCard(course), message: "Your course is now live." });
}));
app.get("/api/instructor/courses", requireAuth, requireRole("instructor"), asyncRoute(async (req, res) => {
  const courses = await Course.find({ instructor: req.user.id }).sort({ updatedAt: -1 });
  const cards = await Promise.all(courses.map(async course => {
    const [learners, revenue] = await Promise.all([
      Enrollment.countDocuments({ course: course.id }),
      Payment.aggregate([{ $match: { course: course._id, status: "paid" } }, { $group: { _id: null, total: { $sum: "$amountInPaise" } } }])
    ]);
    return { ...asCourseCard(course), status: course.status, learners, revenueInPaise: revenue[0]?.total || 0, updatedAt: course.updatedAt };
  }));
  res.json({ courses: cards });
}));

app.post("/api/enrollments/:courseId/free", requireAuth, requireRole("student"), asyncRoute(async (req, res) => {
  const course = await Course.findOne({ _id: req.params.courseId, status: "published" });
  if (!course) return res.status(404).json({ message: "Course not found." });
  if (course.priceInPaise > 0) return res.status(400).json({ message: "This course requires payment." });
  const enrollment = await Enrollment.findOneAndUpdate(
    { student: req.user.id, course: course.id },
    { $setOnInsert: { student: req.user.id, course: course.id, source: "free" } },
    { upsert: true, new: true }
  );
  res.status(201).json({ enrollment });
}));
app.get("/api/me/courses", requireAuth, requireRole("student"), asyncRoute(async (req, res) => {
  const enrollments = await Enrollment.find({ student: req.user.id }).populate({
    path: "course",
    populate: { path: "instructor", select: "name headline" }
  }).sort({ enrolledAt: -1 });
  res.json({ courses: enrollments.filter(item => item.course).map(item => ({
    ...asCourseCard(item.course),
    enrolledAt: item.enrolledAt,
    completedLessons: item.completedLessons,
    lastLessonId: item.lastLessonId,
    watchTimeByLesson: Object.fromEntries(item.watchTimeByLesson || []),
    completedCount: item.completedLessons.length
  })) });
}));
app.patch("/api/me/courses/:courseId/progress", requireAuth, requireRole("student"), asyncRoute(async (req, res) => {
  const input = z.object({
    lessonId: z.string().min(1),
    completed: z.boolean().optional(),
    watchedSeconds: z.number().int().min(0).max(86400).optional()
  }).parse(req.body);
  const [course, enrollment] = await Promise.all([
    Course.findOne({ _id: req.params.courseId, status: "published" }),
    Enrollment.findOne({ student: req.user.id, course: req.params.courseId })
  ]);
  if (!course || !enrollment) return res.status(404).json({ message: "Course enrollment not found." });
  const lesson = course.modules.flatMap(unit => unit.lessons).find(item => item.id === input.lessonId);
  if (!lesson) return res.status(404).json({ message: "Lesson not found." });
  if (input.completed === true && !enrollment.completedLessons.includes(input.lessonId)) enrollment.completedLessons.push(input.lessonId);
  if (input.completed === false) enrollment.completedLessons = enrollment.completedLessons.filter(id => id !== input.lessonId);
  if (input.watchedSeconds !== undefined) {
    const previous = enrollment.watchTimeByLesson.get(input.lessonId) || 0;
    enrollment.watchTimeByLesson.set(input.lessonId, Math.max(previous, input.watchedSeconds));
  }
  enrollment.lastLessonId = input.lessonId;
  await enrollment.save();
  res.json({
    completedLessons: enrollment.completedLessons,
    lastLessonId: enrollment.lastLessonId,
    watchTimeByLesson: Object.fromEntries(enrollment.watchTimeByLesson)
  });
}));

app.post("/api/payments/order", requireAuth, requireRole("student"), asyncRoute(async (req, res) => {
  const course = await Course.findOne({ _id: req.body.courseId, status: "published" });
  if (!course) return res.status(404).json({ message: "Course not found." });
  if (course.priceInPaise <= 0) return res.status(400).json({ message: "This course is free." });
  if (await Enrollment.exists({ student: req.user.id, course: course.id })) return res.status(409).json({ message: "You already have access to this course." });
  const provider = razorpayClient();
  if (!provider) return res.status(503).json({ message: "Paid checkout is not configured. Add Razorpay test credentials to the server environment." });
  const order = await provider.orders.create({
    amount: course.priceInPaise,
    currency: "INR",
    receipt: "learnova_" + crypto.randomBytes(10).toString("hex")
  });
  await Payment.create({ student: req.user.id, course: course.id, orderId: order.id, amountInPaise: course.priceInPaise });
  res.json({
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
    keyId: process.env.RAZORPAY_KEY_ID,
    courseName: course.title,
    learnerName: req.user.name,
    learnerEmail: req.user.email
  });
}));
app.post("/api/payments/verify", requireAuth, requireRole("student"), asyncRoute(async (req, res) => {
  const input = z.object({
    razorpay_order_id: z.string(),
    razorpay_payment_id: z.string(),
    razorpay_signature: z.string(),
    courseId: z.string()
  }).parse(req.body);
  const order = await Payment.findOne({ orderId: input.razorpay_order_id, student: req.user.id, course: input.courseId, status: "created" });
  if (!order) return res.status(404).json({ message: "Payment order not found." });
  const expected = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || "")
    .update(input.razorpay_order_id + "|" + input.razorpay_payment_id).digest("hex");
  const received = Buffer.from(input.razorpay_signature, "hex");
  const expectedBytes = Buffer.from(expected, "hex");
  if (received.length !== expectedBytes.length || !crypto.timingSafeEqual(received, expectedBytes)) {
    return res.status(400).json({ message: "Payment signature could not be verified." });
  }
  order.status = "paid";
  order.paymentId = input.razorpay_payment_id;
  await order.save();
  const enrollment = await Enrollment.findOneAndUpdate(
    { student: req.user.id, course: input.courseId },
    { $setOnInsert: { student: req.user.id, course: input.courseId, source: "razorpay" } },
    { upsert: true, new: true }
  );
  res.json({ message: "Payment verified. Course access is ready.", enrollment });
}));

app.post("/api/courses/:courseId/reviews", requireAuth, requireRole("student"), asyncRoute(async (req, res) => {
  const input = z.object({ rating: z.number().int().min(1).max(5), comment: z.string().trim().min(4).max(1200) }).parse(req.body);
  if (!(await Enrollment.exists({ student: req.user.id, course: req.params.courseId }))) {
    return res.status(403).json({ message: "Enroll in the course before leaving a review." });
  }
  const review = await Review.findOneAndUpdate(
    { student: req.user.id, course: req.params.courseId },
    { $set: input, $setOnInsert: { student: req.user.id, course: req.params.courseId } },
    { upsert: true, new: true, runValidators: true }
  ).populate("student", "name avatarUrl");
  res.status(201).json({ review });
}));

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 100 * 1024 * 1024 } });
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});
app.post("/api/uploads", requireAuth, requireRole("instructor"), upload.single("file"), asyncRoute(async (req, res) => {
  if (!req.file) return res.status(400).json({ message: "Choose a file to upload." });
  if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    return res.status(503).json({ message: "Uploads are not configured. Add Cloudinary credentials to the server environment." });
  }
  if (!req.file.mimetype.startsWith("image/") && !req.file.mimetype.startsWith("video/")) return res.status(415).json({ message: "Upload an image or video file." });
  const resourceType = req.file.mimetype.startsWith("video/") ? "video" : "image";
  const result = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ folder: "learnova", resource_type: resourceType }, (error, data) => error ? reject(error) : resolve(data));
    stream.end(req.file.buffer);
  });
  res.status(201).json({ url: result.secure_url, publicId: result.public_id, resourceType });
}));
app.post("/api/uploads/sign", requireAuth, requireRole("instructor"), (req, res) => {
  if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    return res.status(503).json({ message: "Uploads are not configured. Add Cloudinary credentials to the server environment." });
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = "learnova";
  const signature = cloudinary.utils.api_sign_request({ folder, timestamp }, process.env.CLOUDINARY_API_SECRET);
  res.json({ cloudName: process.env.CLOUDINARY_CLOUD_NAME, apiKey: process.env.CLOUDINARY_API_KEY, timestamp, folder, signature });
});

app.get("/api/instructor/analytics", requireAuth, requireRole("instructor"), asyncRoute(async (req, res) => {
  const courses = await Course.find({ instructor: req.user.id }).select("_id title status");
  const ids = courses.map(course => course._id);
  const twelveMonthsAgo = new Date();
  twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 11, 1);
  twelveMonthsAgo.setHours(0, 0, 0, 0);
  const [learnerCount, revenueRows, enrollmentRows, reviewRows] = await Promise.all([
    Enrollment.countDocuments({ course: { $in: ids } }),
    Payment.aggregate([{ $match: { course: { $in: ids }, status: "paid" } }, { $group: { _id: null, total: { $sum: "$amountInPaise" }, sales: { $sum: 1 } } }]),
    Enrollment.aggregate([{ $match: { course: { $in: ids }, enrolledAt: { $gte: twelveMonthsAgo } } }, { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$enrolledAt" } }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    Review.aggregate([{ $match: { course: { $in: ids } } }, { $group: { _id: "$course", average: { $avg: "$rating" }, count: { $sum: 1 } } }])
  ]);
  res.json({
    overview: {
      courses: courses.length,
      published: courses.filter(course => course.status === "published").length,
      learners: learnerCount,
      revenueInPaise: revenueRows[0]?.total || 0,
      sales: revenueRows[0]?.sales || 0,
      averageRating: reviewRows.length ? reviewRows.reduce((sum, row) => sum + row.average, 0) / reviewRows.length : 0
    },
    enrollmentTrend: enrollmentRows.map(row => ({ month: row._id, learners: row.count }))
  });
}));
app.get("/api/instructor/analytics.csv", requireAuth, requireRole("instructor"), asyncRoute(async (req, res) => {
  const courses = await Course.find({ instructor: req.user.id }).select("_id title status");
  const rows = await Promise.all(courses.map(async course => {
    const [learners, payments, reviews] = await Promise.all([
      Enrollment.countDocuments({ course: course.id }),
      Payment.aggregate([{ $match: { course: course._id, status: "paid" } }, { $group: { _id: null, total: { $sum: "$amountInPaise" } } }]),
      Review.aggregate([{ $match: { course: course._id } }, { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } }])
    ]);
    return { title: course.title, status: course.status, learners, revenue: toRupees(payments[0]?.total || 0), rating: (reviews[0]?.average || 0).toFixed(2), reviews: reviews[0]?.count || 0 };
  }));
  const csv = ["Course,Status,Learners,Revenue INR,Rating,Reviews", ...rows.map(row =>
    [row.title, row.status, row.learners, row.revenue, row.rating, row.reviews].map(value => '"' + String(value).replaceAll('"', '""') + '"').join(",")
  )].join("\n");
  res.type("text/csv").set("Content-Disposition", "attachment; filename=learnova-instructor-analytics.csv").send(csv);
}));

app.use("/api", (req, res) => res.status(404).json({ message: "API route not found." }));
app.use((error, req, res, next) => {
  if (error instanceof z.ZodError) return res.status(400).json({ message: "Please check the submitted information.", errors: error.issues });
  if (Number.isInteger(error?.statusCode) && error.statusCode >= 400 && error.statusCode < 600) return res.status(error.statusCode).json({ message: error.message });
  if (error?.code === 11000) return res.status(409).json({ message: "That record already exists." });
  if (error?.name === "MulterError") return res.status(400).json({ message: error.code === "LIMIT_FILE_SIZE" ? "Files must be 100 MB or smaller." : "File upload could not be completed." });
  console.error(error);
  res.status(500).json({ message: process.env.NODE_ENV === "production" ? "Something went wrong. Please try again." : error.message || "Server error." });
});
app.use(express.static(webDist));
app.get("*", (req, res) => res.sendFile(path.join(webDist, "index.html")));

let connectionPromise;
export async function connectToDatabase() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (mongoose.connection.readyState === 2 && connectionPromise) return connectionPromise;
  if (mongoose.connection.readyState === 0) connectionPromise = undefined;
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI || "mongodb://localhost:27017/learnova";
  if (!connectionPromise) {
    connectionPromise = mongoose.connect(uri, {
      serverSelectionTimeoutMS: Number(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS || 10000),
      maxPoolSize: Number(process.env.MONGO_MAX_POOL_SIZE || 5)
    }).catch((error) => {
      connectionPromise = undefined;
      throw error;
    });
  }
  return connectionPromise;
}

export { app };

