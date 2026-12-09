# Learnova

Learnova is an original, full-stack course platform for people who want to learn useful skills and instructors who want to teach them. It uses React, Express, MongoDB, and Node.js.

## What it includes

- Student and instructor accounts with role-based access
- Six-digit email verification, optional sign-in OTP, secure password hashing, HTTP-only sign-in cookies, and password reset
- Course discovery with search, category, level, and price sorting
- Instructor course creation, video and thumbnail uploads, and publishing
- Student enrollment, lesson player, watch-time tracking, and completion progress
- Razorpay order creation and server-side payment signature verification
- Enrolled-student ratings and reviews
- Instructor overview with learner counts, paid revenue, course ratings, enrollment trend, and CSV export
- Responsive learner, instructor, catalog, and course pages

Payment, email, and media services use credentials from environment variables. The catalog includes four safe sample courses on first use. You can run the course catalog and free lessons locally without configuring payment or media providers. Paid checkout requires Razorpay credentials; email verification and optional sign-in OTP require SMTP; uploads require Cloudinary.

## Run locally

Requirements: Node.js 20 or newer and MongoDB 7 or newer.

1. Copy .env.example to .env and set a long random JWT_SECRET. Keep .env private.
2. Make sure MongoDB is running at the MONGO_URI value in .env.
3. Install dependencies and start both apps:

   ```bash
   npm install
   npm install --prefix client
   npm install --prefix server
   npm run seed --prefix server
   npm run dev
   ```

4. Open http://localhost:5173. The API runs on port 4000.

The seed command creates sample accounts and courses:

- Student: alex@learnova.local / learnova123
- Instructor: maya@learnova.local / learnova123

These are local demo credentials. Change them before using any shared or production database.

## Run with Docker Compose

Copy .env.example to .env, set JWT_SECRET to a random value, then run:

```bash
docker compose up --build
docker compose exec app npm run seed --prefix server
```

Open http://localhost:4000. Compose starts MongoDB and the app. Its database is stored in the learnova-data volume.

## Deploy to Vercel

The repository includes Vercel configuration for the React build and Express API. Import Magma632/learnova as a Vercel project with the repository root as the project root. Vercel installs the client and server packages, runs npm run build, and publishes client/dist for the website; requests under /api run through the Express function.

The application needs MongoDB. In Vercel, add the MongoDB Atlas native integration, create a Free cluster, and connect it to this project. The integration provides MONGODB_URI. Set a strong JWT_SECRET in the Vercel project environment. Set WEB_ORIGIN and APP_ORIGIN to the deployed site URL when you have it.

The free Atlas integration currently offers a $0 cluster without a credit card. Atlas requires allowing Vercel's changing function IP addresses; review the database access list after setup.

SMTP, Razorpay, and Cloudinary use environment variables. Without SMTP, production users cannot complete email verification, password reset, or optional sign-in OTP. Without Razorpay, paid checkout is unavailable. Without Cloudinary, instructors can paste media URLs but cannot upload files.

The sample seed command creates local demo users with a shared example password. It is blocked in production unless ALLOW_DEMO_SEED=true is explicitly set. Do not use the seeded demo accounts on a live database.

## Optional service setup

### Email

Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and MAIL_FROM. New accounts must verify their email with a six-digit code that expires after 10 minutes. Set LOGIN_OTP_ENABLED=true to require an additional email code each time a verified account signs in. Codes are rate limited, limited to five attempts, and stored as keyed hashes; set OTP_HASH_SECRET or use JWT_SECRET for the hash key. In local development without SMTP, codes are printed in the API console and included in the response for development only. Production mode never returns codes to the browser. A production deployment needs valid SMTP credentials before email verification or login OTP can work.

The four sample courses are inserted idempotently when the course catalog is first requested. Their owner is a hidden system instructor with a random password; the seed does not create a public demo login. Set SEED_SAMPLE_COURSES=false to disable this bootstrap.

### Razorpay

Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET on the server. Use Razorpay test credentials for local checkout. The backend verifies the checkout signature before marking a payment paid and creating the enrollment.

### Cloudinary

Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET on the server. Instructor uploads accept image and video files up to 100 MB.

## API map

| Area | Routes |
| --- | --- |
| Auth | POST /api/auth/register, POST /api/auth/login, POST /api/auth/verify-email, POST /api/auth/verify-login, POST /api/auth/resend-code, POST /api/auth/forgot-password, POST /api/auth/reset-password, GET /api/auth/me, POST /api/auth/logout |
| Catalog | GET /api/courses, GET /api/courses/:slug |
| Instructor | POST /api/courses, PATCH /api/courses/:id, POST /api/courses/:id/publish, GET /api/instructor/courses, GET /api/instructor/analytics, GET /api/instructor/analytics.csv, POST /api/uploads, POST /api/uploads/sign |
| Learner | POST /api/enrollments/:courseId/free, GET /api/me/courses, PATCH /api/me/courses/:courseId/progress, POST /api/courses/:courseId/reviews |
| Checkout | POST /api/payments/order, POST /api/payments/verify |
| Health | GET /api/health |

The API uses JSON request bodies except for media uploads, which use multipart form data. Authentication is stored in an HTTP-only cookie.

## Project structure

```text
client/   React + Vite user interface
server/   Express API, MongoDB models, and seed data
Dockerfile
docker-compose.yml
```

## Production notes

- Set NODE_ENV=production, a unique JWT_SECRET, WEB_ORIGIN, and the provider credentials in the hosting environment. Configure SMTP before enabling `LOGIN_OTP_ENABLED=true`.
- Keep provider secrets on the server. Do not put Razorpay secret or Cloudinary secret values in client-side variables.
- Configure MongoDB with a private connection string and backups.
- Verify email delivery and test Razorpay in test mode before accepting payments.
- The sample seeded videos and course art are placeholders. Replace them with media you have the rights to use.

