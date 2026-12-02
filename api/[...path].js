import { app, connectToDatabase } from "../server/src/index.js";

export default async function handler(req, res) {
  try {
    await connectToDatabase();
    return app(req, res);
  } catch (error) {
    console.error("Database connection failed", error);
    return res.status(503).json({ message: "The database is temporarily unavailable." });
  }
}

