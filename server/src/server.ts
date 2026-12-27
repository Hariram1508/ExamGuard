import "dotenv/config";
import http from "http";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import mongoose from "mongoose";
import rateLimit from "express-rate-limit";
import authRoutes from "./routes/auth.js";
import dashboardRoutes from "./routes/dashboard.js";
import examRoutes from "./routes/exams.js";
import attemptRoutes from "./routes/attempts.js";
import aiRoutes from "./routes/ai.js";
import { initSocket } from "./realtime/socket.js";

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(morgan("dev"));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 400,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests, please try again later." },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many authentication attempts, try again in 15 minutes." },
});

app.use("/api", apiLimiter);
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", name: "ExamGuard API", version: "2.0.0" });
});

app.use("/api/auth", authRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/exams", examRoutes);
app.use("/api/attempts", attemptRoutes);
app.use("/api/ai", aiRoutes);

app.use((_req, res) => {
  res.status(404).json({ message: "API endpoint not found" });
});

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  if (err?.code === 11000) {
    res.status(409).json({ message: "Duplicate record conflict" });
    return;
  }
  res.status(err?.status || 500).json({ message: err?.message || "Internal server error" });
});

const port = Number(process.env.PORT || 5000);
if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET environment variable is required");
  process.exit(1);
}

const httpServer = http.createServer(app);
initSocket(httpServer);

mongoose
  .connect(process.env.MONGODB_URI || "")
  .then(() => {
    httpServer.listen(port, () => console.log(`ExamGuard API v2.1 + Socket.IO listening on port ${port}`));
  })
  .catch((err) => {
    console.error("MongoDB connection failed:", err);
    process.exit(1);
  });
