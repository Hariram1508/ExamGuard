import mongoose, { Schema, Document } from "mongoose";

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  role: "admin" | "student";
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, unique: true, lowercase: true, required: true, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ["admin", "student"], default: "student" },
  },
  { timestamps: true }
);

export const User = mongoose.model<IUser>("User", userSchema);
