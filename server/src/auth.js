import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import { User } from "./models.js";
const COOKIE_NAME = "learnova_token";
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function createToken(user) {
  if (!process.env.JWT_SECRET) {
    const error = new Error("Sign-in is unavailable until JWT_SECRET is configured on the server.");
    error.statusCode = 503;
    throw error;
  }
  return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "7d" });
}
export function setAuthCookie(res, user) {
  res.cookie(COOKIE_NAME, createToken(user), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: WEEK_MS
  });
}
export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) return res.status(401).json({ message: "Please sign in to continue." });
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.sub);
    if (!user) return res.status(401).json({ message: "Your session is no longer valid." });
    req.user = user;
    next();
  } catch {
    res.clearCookie(COOKIE_NAME);
    return res.status(401).json({ message: "Please sign in again." });
  }
}
export async function optionalAuth(req, res, next) {
  try {
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) return next();
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findById(decoded.sub) || undefined;
  } catch {
    req.user = undefined;
  }
  next();
}
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ message: "You do not have permission for this action." });
    next();
  };
}
export function makeSecret() {
  return crypto.randomBytes(32).toString("hex");
}
export function makeEmailOtp() {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}
export function hashEmailOtp(email, code) {
  const secret = process.env.OTP_HASH_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    const error = new Error("Email verification is not configured. Add OTP_HASH_SECRET or JWT_SECRET to the server environment.");
    error.statusCode = 503;
    throw error;
  }
  return crypto.createHmac("sha256", secret).update(email.toLowerCase() + ":" + code).digest("hex");
}
export function hashSecret(secret) {
  return crypto.createHash("sha256").update(secret).digest("hex");
}
export function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatarUrl: user.avatarUrl || "",
    headline: user.headline || "",
    bio: user.bio || ""
  };
}

