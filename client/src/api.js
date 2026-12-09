const API_ROOT = "/api";

async function request(path, options = {}) {
  const response = await fetch(API_ROOT + path, {
    credentials: "include",
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(options.headers || {})
    }
  });
  if (response.status === 204) return null;
  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json") ? await response.json() : await response.text();
  if (!response.ok) {
    const error = new Error(data?.message || "The request could not be completed.");
    error.status = response.status;
    error.details = data?.errors;
    throw error;
  }
  return data;
}
const json = (value) => JSON.stringify(value);

export const api = {
  me: () => request("/auth/me"),
  login: (email, password) => request("/auth/login", { method: "POST", body: json({ email, password }) }),
  register: (payload) => request("/auth/register", { method: "POST", body: json(payload) }),
  verifyEmail: (email, code) => request("/auth/verify-email", { method: "POST", body: json({ email, code }) }),
  verifyEmailToken: (token) => request("/auth/verify-email", { method: "POST", body: json({ token }) }),
  verifyLogin: (email, code, challengeToken) => request("/auth/verify-login", { method: "POST", body: json({ email, code, challengeToken }) }),
  resendOtp: (email, purpose = "verify-email", challengeToken) => request("/auth/resend-code", { method: "POST", body: json({ email, purpose, ...(challengeToken ? { challengeToken } : {}) }) }),
  logout: () => request("/auth/logout", { method: "POST" }),
  forgotPassword: (email) => request("/auth/forgot-password", { method: "POST", body: json({ email }) }),
  resetPassword: (token, password) => request("/auth/reset-password", { method: "POST", body: json({ token, password }) }),
  courses: (params = {}) => {
    const search = new URLSearchParams(Object.entries(params).filter(([, value]) => value));
    return request("/courses" + (search.size ? "?" + search.toString() : ""));
  },
  course: (slug) => request("/courses/" + encodeURIComponent(slug)),
  createCourse: (payload) => request("/courses", { method: "POST", body: json(payload) }),
  publishCourse: (id) => request("/courses/" + id + "/publish", { method: "POST" }),
  instructorCourses: () => request("/instructor/courses"),
  analytics: () => request("/instructor/analytics"),
  enroll: (id) => request("/enrollments/" + id + "/free", { method: "POST" }),
  myCourses: () => request("/me/courses"),
  progress: (courseId, lessonId, completed, watchedSeconds) => request("/me/courses/" + courseId + "/progress", {
    method: "PATCH",
    body: json({ lessonId, ...(completed === undefined ? {} : { completed }), ...(watchedSeconds === undefined ? {} : { watchedSeconds }) })
  }),
  createOrder: (courseId) => request("/payments/order", { method: "POST", body: json({ courseId }) }),
  verifyPayment: (payload) => request("/payments/verify", { method: "POST", body: json(payload) }),
  review: (courseId, payload) => request("/courses/" + courseId + "/reviews", { method: "POST", body: json(payload) }),
  upload: async (file) => {
    const signed = await request("/uploads/sign", { method: "POST" });
    const resourceType = file.type.startsWith("video/") ? "video" : "image";
    const body = new FormData();
    body.append("file", file);
    body.append("api_key", signed.apiKey);
    body.append("timestamp", String(signed.timestamp));
    body.append("folder", signed.folder);
    body.append("signature", signed.signature);
    const response = await fetch("https://api.cloudinary.com/v1_1/" + signed.cloudName + "/" + resourceType + "/upload", {
      method: "POST",
      body
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result?.error?.message || "The upload could not be completed.");
    return { url: result.secure_url, publicId: result.public_id, resourceType };
  },
  analyticsCsv: () => fetch(API_ROOT + "/instructor/analytics.csv", { credentials: "include" })
};

export function formatMoney(paise) {
  if (!paise) return "Free";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(paise / 100);
}

