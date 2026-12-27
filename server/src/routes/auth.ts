import crypto from "crypto";
import { Router } from "express";
import bcrypt from "bcryptjs";
import { User } from "../models.js";
import { asyncRoute, auth, clearAuthCookie, setAuthCookie, signToken } from "../middleware/auth.js";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  profileUpdateSchema,
  registerSchema,
  resetPasswordSchema,
} from "../validation/schemas.js";

const router = Router();

router.post(
  "/register",
  asyncRoute(async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid input" });
      return;
    }
    const { name, email, password } = parsed.data;
    if (await User.exists({ email })) {
      res.status(409).json({ message: "Email already registered" });
      return;
    }
    const hashed = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, password: hashed, role: "student" });
    const token = signToken(user.id);
    setAuthCookie(res, token);
    res.status(201).json({
      token,
      user: { id: String(user._id), name: user.name, email: user.email, role: user.role },
    });
  })
);

router.post(
  "/login",
  asyncRoute(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid credentials" });
      return;
    }
    const { email, password } = parsed.data;
    const user = await User.findOne({ email }).select("+password");
    if (!user || !(await bcrypt.compare(password, user.password))) {
      res.status(401).json({ message: "Incorrect email or password" });
      return;
    }
    const token = signToken(user.id);
    setAuthCookie(res, token);
    res.json({
      token,
      user: { id: String(user._id), name: user.name, email: user.email, role: user.role },
    });
  })
);

router.post("/logout", (_req, res) => {
  clearAuthCookie(res);
  res.json({ message: "Signed out" });
});

router.get(
  "/me",
  auth,
  asyncRoute(async (req, res) => {
    const user = req.user!;
    res.json({
      user: { id: String(user._id), name: user.name, email: user.email, role: user.role },
    });
  })
);

router.patch(
  "/profile",
  auth,
  asyncRoute(async (req, res) => {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid name" });
      return;
    }
    const user = await User.findByIdAndUpdate(
      req.user!._id,
      { name: parsed.data.name },
      { new: true }
    );
    res.json({
      user: { id: user!.id, name: user!.name, email: user!.email, role: user!.role },
    });
  })
);

router.patch(
  "/password",
  auth,
  asyncRoute(async (req, res) => {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid password" });
      return;
    }
    const user = await User.findById(req.user!._id).select("+password");
    if (!user || !(await bcrypt.compare(parsed.data.currentPassword, user.password))) {
      res.status(401).json({ message: "Current password is incorrect" });
      return;
    }
    user.password = await bcrypt.hash(parsed.data.newPassword, 12);
    await user.save();
    res.json({ message: "Password updated successfully" });
  })
);

router.post(
  "/forgot-password",
  asyncRoute(async (req, res) => {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid email" });
      return;
    }
    const user = await User.findOne({ email: parsed.data.email });
    if (!user) {
      // Avoid account enumeration
      res.json({ message: "If that email exists, a reset code has been issued." });
      return;
    }
    const rawToken = crypto.randomBytes(3).toString("hex").toUpperCase(); // 6-char code
    const hash = crypto.createHash("sha256").update(rawToken).digest("hex");
    user.resetTokenHash = hash;
    user.resetTokenExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    console.log(`[ExamGuard Password Reset] ${user.email} -> code: ${rawToken}`);

    res.json({
      message: "Reset code generated (valid for 15 minutes).",
      ...(process.env.NODE_ENV !== "production" ? { devResetToken: rawToken } : {}),
    });
  })
);

router.post(
  "/reset-password",
  asyncRoute(async (req, res) => {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid request" });
      return;
    }
    const hash = crypto
      .createHash("sha256")
      .update(parsed.data.token.toUpperCase())
      .digest("hex");
    const user = await User.findOne({
      email: parsed.data.email,
      resetTokenHash: hash,
      resetTokenExpiresAt: { $gt: new Date() },
    }).select("+resetTokenHash +resetTokenExpiresAt");

    if (!user) {
      res.status(400).json({ message: "Invalid or expired reset code" });
      return;
    }
    user.password = await bcrypt.hash(parsed.data.newPassword, 12);
    user.resetTokenHash = null;
    user.resetTokenExpiresAt = null;
    await user.save();
    res.json({ message: "Password reset successful. You can now sign in." });
  })
);

export default router;
