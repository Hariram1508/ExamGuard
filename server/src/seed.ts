import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { User, Exam } from "./models.js";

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

  const mockExams = [
    {
      title: "Full Stack Fundamentals – Mock Test",
      description: "Core HTTP, React, MongoDB, and REST API concepts with explanations.",
      subject: "Computer Science",
      durationMinutes: 20,
      passPercentage: 40,
      negativeMarking: 0.25,
      shuffleQuestions: true,
      shuffleOptions: true,
      requireFullscreen: true,
      maxViolations: 3,
      totalMarks: 5,
      status: "published" as const,
      createdBy: admin._id,
      questions: [
        {
          prompt: "Which protocol transfers web pages over the internet?",
          options: ["FTP", "HTTP", "SMTP", "SSH"],
          correctAnswer: 1,
          marks: 1,
          explanation: "HTTP (Hypertext Transfer Protocol) is the foundation of data communication on the web.",
        },
        {
          prompt: "Which React hook manages local component state?",
          options: ["useMemo", "useRef", "useState", "useEffect"],
          correctAnswer: 2,
          marks: 1,
          explanation: "useState returns a stateful value and a function to update it.",
        },
        {
          prompt: "MongoDB stores documents in which binary format internally?",
          options: ["BSON", "CSV", "XML", "YAML"],
          correctAnswer: 0,
          marks: 1,
          explanation: "BSON (Binary JSON) extends JSON with additional data types such as Date and ObjectId.",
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
          explanation: "REST stands for Representational State Transfer, an architectural style for web APIs.",
        },
        {
          prompt: "Which HTTP status code indicates a resource was successfully created?",
          options: ["200", "201", "301", "404"],
          correctAnswer: 1,
          marks: 1,
          explanation: "201 Created means the request succeeded and resulted in one or more new resources.",
        },
      ],
    },
    {
      title: "Data Structures & Algorithms – Sprint",
      description: "Quick timed challenge covering complexity, trees, and sorting.",
      subject: "Algorithms",
      durationMinutes: 15,
      passPercentage: 50,
      negativeMarking: 0,
      shuffleQuestions: false,
      shuffleOptions: false,
      requireFullscreen: true,
      maxViolations: 3,
      totalMarks: 4,
      status: "published" as const,
      createdBy: admin._id,
      questions: [
        {
          prompt: "What is the time complexity of binary search on a sorted array?",
          options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
          correctAnswer: 1,
          marks: 1,
          explanation: "Binary search halves the search interval at each step, resulting in O(log n) time.",
        },
        {
          prompt: "Which data structure operates on a LIFO (Last In, First Out) principle?",
          options: ["Queue", "Stack", "Linked List", "Heap"],
          correctAnswer: 1,
          marks: 1,
          explanation: "A Stack pushes and pops elements from the same end (top), following LIFO.",
        },
        {
          prompt: "Which traversal of a Binary Search Tree yields elements in sorted order?",
          options: ["Pre-order", "Post-order", "In-order", "Level-order"],
          correctAnswer: 2,
          marks: 1,
          explanation: "In-order traversal visits Left → Root → Right, producing ascending sorted output for a BST.",
        },
        {
          prompt: "What is the worst-case time complexity of QuickSort?",
          options: ["O(n)", "O(n log n)", "O(n²)", "O(log n)"],
          correctAnswer: 2,
          marks: 1,
          explanation: "Poor pivot choices (like already sorted input with first/last pivot) cause O(n²).",
        },
      ],
    },
  ];

  for (const data of mockExams) {
    if (!(await Exam.exists({ title: data.title }))) {
      await Exam.create(data);
    }
  }

  console.log("Seed complete.");
  console.log("Admin: admin@examguard.dev / Admin@12345");
  console.log("Student: student@examguard.dev / Student@12345");
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
