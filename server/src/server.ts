import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import mongoose from "mongoose";
import authRoutes from "./routes/auth.js";
import dashboardRoutes from "./routes/dashboard.js";
import examRoutes from "./routes/exams.js";
import attemptRoutes from "./routes/attempts.js";
import { createRateLimiter } from "./middleware/rateLimit.js";

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));

const authLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  max: 30,
  message: "Too many auth attempts. Please wait 15 minutes and try again.",
});

const apiLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 240,
});

app.get("/api/health", (_req, res) =>
  res.json({ status: "ok", name: "ExamGuard API" })
);

app.use("/api", apiLimiter);
app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/exams", examRoutes);
app.use("/api", attemptRoutes);

app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error(err);
    res.status(500).json({ message: "Internal server error" });
  }
);

const port = Number(process.env.PORT || 5000);
mongoose
  .connect(process.env.MONGODB_URI || "")
  .then(() => {
    app.listen(port, () => console.log(`ExamGuard API listening on ${port}`));
  })
  .catch((err) => {
    console.error("MongoDB connection failed", err);
    process.exit(1);
  });
