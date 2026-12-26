import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { User } from "./models/User.js";
import { Exam } from "./models/Exam.js";

async function main() {
  await mongoose.connect(process.env.MONGODB_URI || "");

  const admin = await User.findOneAndUpdate(
    { email: "admin@examguard.dev" },
    {
      name: "ExamGuard Admin",
      email: "admin@examguard.dev",
      password: await bcrypt.hash("Admin@12345", 12),
      role: "admin",
    },
    { upsert: true, new: true }
  );

  await User.findOneAndUpdate(
    { email: "student@examguard.dev" },
    {
      name: "Demo Student",
      email: "student@examguard.dev",
      password: await bcrypt.hash("Student@12345", 12),
      role: "student",
    },
    { upsert: true, new: true }
  );

  const sampleExams = [
    {
      title: "Full Stack Fundamentals – Mock Test",
      description:
        "Proctored assessment covering HTTP, React state, MongoDB internals, and REST architecture.",
      subject: "Computer Science",
      durationMinutes: 20,
      totalMarks: 5,
      passingPercentage: 60,
      negativeMarking: 0,
      shuffleQuestions: true,
      shuffleOptions: true,
      proctoring: {
        enabled: true,
        maxWarnings: 3,
        requireFullscreen: true,
        blockCopyPaste: true,
      },
      status: "published" as const,
      createdBy: admin._id,
      questions: [
        {
          prompt: "Which protocol transfers web pages between browser and server?",
          options: ["FTP", "HTTP", "SMTP", "SSH"],
          correctAnswer: 1,
          marks: 1,
          explanation: "HTTP (Hypertext Transfer Protocol) is the foundation of web data transfer.",
        },
        {
          prompt: "Which React hook manages local component state?",
          options: ["useMemo", "useRef", "useState", "useEffect"],
          correctAnswer: 2,
          marks: 1,
          explanation: "useState returns a stateful value and a setter function to trigger re-renders.",
        },
        {
          prompt: "MongoDB stores documents in which binary format internally?",
          options: ["BSON", "CSV", "XML", "YAML"],
          correctAnswer: 0,
          marks: 1,
          explanation: "MongoDB uses BSON (Binary JSON) for rich types and fast traversal.",
        },
        {
          prompt: "What does REST stand for?",
          options: [
            "Remote Execution State Transfer",
            "Representational State Transfer",
            "Reusable Server Transfer",
            "Request Standard Technology",
          ],
          correctAnswer: 1,
          marks: 1,
          explanation: "REST stands for Representational State Transfer, defined by Roy Fielding.",
        },
        {
          prompt: "Which HTTP status code indicates successful resource creation?",
          options: ["200", "201", "301", "404"],
          correctAnswer: 1,
          marks: 1,
          explanation: "201 Created confirms a new resource was created by the request.",
        },
      ],
    },
    {
      title: "JavaScript & TypeScript Core Check",
      description:
        "Timed technical quiz testing closures, async/await, and TypeScript type narrowing.",
      subject: "Web Development",
      durationMinutes: 15,
      totalMarks: 8,
      passingPercentage: 50,
      negativeMarking: 0.25,
      shuffleQuestions: false,
      shuffleOptions: true,
      proctoring: {
        enabled: true,
        maxWarnings: 3,
        requireFullscreen: true,
        blockCopyPaste: true,
      },
      status: "published" as const,
      createdBy: admin._id,
      questions: [
        {
          prompt: "What does `typeof null` evaluate to in JavaScript?",
          options: ['"null"', '"undefined"', '"object"', '"boolean"'],
          correctAnswer: 2,
          marks: 2,
          explanation: "Due to a historical JS quirk, typeof null evaluates to 'object'.",
        },
        {
          prompt: "Which TypeScript utility type makes all properties of T optional?",
          options: ["Required<T>", "Readonly<T>", "Partial<T>", "Pick<T, K>"],
          correctAnswer: 2,
          marks: 2,
          explanation: "Partial<T> constructs a type with all properties of T set to optional.",
        },
        {
          prompt: "Which Promise method resolves as soon as all input promises fulfill, or rejects on the first rejection?",
          options: ["Promise.race", "Promise.allSettled", "Promise.all", "Promise.any"],
          correctAnswer: 2,
          marks: 2,
          explanation: "Promise.all fails fast on the first rejection and waits for all to fulfill otherwise.",
        },
        {
          prompt: "In Node.js ESM (`type: module`), how must relative TypeScript imports with NodeNext resolution be written?",
          options: [
            "Without any extension",
            "With .ts extension",
            "With .js extension",
            "With .mjs only",
          ],
          correctAnswer: 2,
          marks: 2,
          explanation: "NodeNext module resolution expects .js extensions matching emitted ESM output.",
        },
      ],
    },
  ];

  for (const sample of sampleExams) {
    if (!(await Exam.exists({ title: sample.title }))) {
      await Exam.create(sample);
    }
  }

  console.log("Seed complete. Admin: admin@examguard.dev / Admin@12345");
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
