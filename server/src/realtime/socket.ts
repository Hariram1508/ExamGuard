import type { Server as HttpServer } from "http";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { User } from "../models.js";

export interface LiveSession {
  socketId: string;
  attemptId: string;
  examId: string;
  examTitle: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  answeredCount: number;
  totalQuestions: number;
  currentQuestion: number;
  violationCount: number;
  trustScore: number;
  lastActiveAt: string;
}

const activeSessions = new Map<string, LiveSession>();
let ioInstance: Server | null = null;

export function getIO() {
  return ioInstance;
}

export function getLiveSessions() {
  return Array.from(activeSessions.values()).sort(
    (a, b) => new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime()
  );
}

export function broadcastSessions() {
  ioInstance?.to("proctors").emit("proctor:sessions", getLiveSessions());
}

export function emitViolationAlert(payload: {
  attemptId: string;
  examId: string;
  studentName: string;
  type: string;
  message: string;
  violationCount: number;
  trustScore: number;
  occurredAt: string;
}) {
  const session = activeSessions.get(payload.attemptId);
  if (session) {
    session.violationCount = payload.violationCount;
    session.trustScore = payload.trustScore;
    session.lastActiveAt = new Date().toISOString();
    broadcastSessions();
  }
  ioInstance?.to("proctors").emit("proctor:violation", payload);
}

export function initSocket(httpServer: HttpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || "http://localhost:5173",
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token =
        (socket.handshake.auth?.token as string) ||
        socket.handshake.headers.authorization?.replace("Bearer ", "");
      if (!token) {
        return next(new Error("Authentication required"));
      }
      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { id: string };
      const user = await User.findById(decoded.id).select("name email role").lean();
      if (!user) return next(new Error("User not found"));
      (socket.data as any).user = {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
      };
      next();
    } catch {
      next(new Error("Invalid token"));
    }
  });

  io.on("connection", (socket) => {
    const user = (socket.data as any).user;

    if (user.role === "admin") {
      socket.on("proctor:join", () => {
        socket.join("proctors");
        socket.emit("proctor:sessions", getLiveSessions());
      });

      socket.on("proctor:warn", ({ attemptId, message }: { attemptId: string; message: string }) => {
        const session = activeSessions.get(attemptId);
        if (!session) return;
        io.to(session.socketId).emit("student:warning", {
          message: message || "Please focus strictly on your examination.",
          from: user.name,
          at: new Date().toISOString(),
        });
      });

      socket.on("proctor:force-submit", ({ attemptId }: { attemptId: string }) => {
        const session = activeSessions.get(attemptId);
        if (!session) return;
        io.to(session.socketId).emit("student:force-submit", {
          message: "Your exam was ended by the proctor.",
          from: user.name,
        });
      });
    }

    if (user.role === "student") {
      socket.on(
        "exam:join",
        (data: {
          attemptId: string;
          examId: string;
          examTitle: string;
          totalQuestions: number;
          answeredCount: number;
          violationCount: number;
          trustScore: number;
        }) => {
          if (!data?.attemptId) return;
          (socket.data as any).attemptId = data.attemptId;
          activeSessions.set(data.attemptId, {
            socketId: socket.id,
            attemptId: data.attemptId,
            examId: data.examId,
            examTitle: data.examTitle,
            studentId: user.id,
            studentName: user.name,
            studentEmail: user.email,
            answeredCount: data.answeredCount || 0,
            totalQuestions: data.totalQuestions || 0,
            currentQuestion: 1,
            violationCount: data.violationCount || 0,
            trustScore: data.trustScore ?? 100,
            lastActiveAt: new Date().toISOString(),
          });
          broadcastSessions();
        }
      );

      socket.on(
        "exam:progress",
        (data: { attemptId: string; answeredCount: number; currentQuestion: number }) => {
          const session = activeSessions.get(data.attemptId);
          if (!session) return;
          session.answeredCount = data.answeredCount;
          session.currentQuestion = data.currentQuestion;
          session.lastActiveAt = new Date().toISOString();
          broadcastSessions();
        }
      );

      socket.on("exam:leave", ({ attemptId }: { attemptId?: string }) => {
        const key = attemptId || (socket.data as any).attemptId;
        if (key && activeSessions.has(key)) {
          activeSessions.delete(key);
          broadcastSessions();
        }
      });
    }

    socket.on("disconnect", () => {
      const attemptId = (socket.data as any).attemptId;
      if (attemptId && activeSessions.get(attemptId)?.socketId === socket.id) {
        activeSessions.delete(attemptId);
        broadcastSessions();
      }
    });
  });

  ioInstance = io;
  return io;
}

export function removeLiveSession(attemptId: string) {
  if (activeSessions.has(attemptId)) {
    activeSessions.delete(attemptId);
    broadcastSessions();
  }
}
