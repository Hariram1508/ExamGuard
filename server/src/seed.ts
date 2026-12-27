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
    {
      title: "JavaScript & TypeScript Mastery",
      description: "Closures, async/await, event loop, and TypeScript types. Webcam proctoring enabled.",
      subject: "Web Development",
      durationMinutes: 20,
      passPercentage: 50,
      negativeMarking: 0.25,
      shuffleQuestions: true,
      shuffleOptions: true,
      requireFullscreen: true,
      requireWebcam: true,
      maxViolations: 3,
      totalMarks: 5,
      status: "published" as const,
      createdBy: admin._id,
      questions: [
        {
          prompt: "Which keyword declares a block-scoped variable that cannot be reassigned?",
          options: ["var", "let", "const", "static"],
          correctAnswer: 2,
          marks: 1,
          explanation: "const is block-scoped and prevents reassignment of the variable binding.",
        },
        {
          prompt: "What does `typeof null` return in JavaScript?",
          options: ["'null'", "'undefined'", "'object'", "'number'"],
          correctAnswer: 2,
          marks: 1,
          explanation: "Due to a historic quirk in JS, typeof null evaluates to 'object'.",
        },
        {
          prompt: "Which TypeScript utility type makes all properties of an interface optional?",
          options: ["Required<T>", "Partial<T>", "Readonly<T>", "Pick<T>"],
          correctAnswer: 1,
          marks: 1,
          explanation: "Partial<T> constructs a type with all properties of T set to optional.",
        },
        {
          prompt: "In the JavaScript event loop, which queue has higher priority?",
          options: ["Macrotask queue", "Microtask queue", "Render queue", "Callback queue"],
          correctAnswer: 1,
          marks: 1,
          explanation: "Microtasks (Promises, queueMicrotask) run before the next macrotask (setTimeout).",
        },
        {
          prompt: "Which array method returns a new array containing only elements that pass a test?",
          options: ["map()", "forEach()", "filter()", "reduce()"],
          correctAnswer: 2,
          marks: 1,
          explanation: "filter() returns a shallow copy of the array with elements matching the predicate.",
        },
      ],
    },
    {
      title: "Database Management Systems (SQL & NoSQL)",
      description: "Normalization, indexing, ACID transactions, and MongoDB aggregation basics.",
      subject: "Databases",
      durationMinutes: 18,
      passPercentage: 40,
      negativeMarking: 0,
      shuffleQuestions: true,
      shuffleOptions: false,
      requireFullscreen: true,
      requireWebcam: false,
      maxViolations: 3,
      totalMarks: 5,
      status: "published" as const,
      createdBy: admin._id,
      questions: [
        {
          prompt: "What does the 'A' in ACID stand for?",
          options: ["Availability", "Atomicity", "Accuracy", "Authentication"],
          correctAnswer: 1,
          marks: 1,
          explanation: "Atomicity ensures a transaction either completes entirely or rolls back completely.",
        },
        {
          prompt: "Which SQL clause is used to filter grouped records after GROUP BY?",
          options: ["WHERE", "HAVING", "ORDER BY", "DISTINCT"],
          correctAnswer: 1,
          marks: 1,
          explanation: "WHERE filters rows before grouping; HAVING filters groups after aggregation.",
        },
        {
          prompt: "Which MongoDB stage is used to filter documents in an aggregation pipeline?",
          options: ["$project", "$group", "$match", "$lookup"],
          correctAnswer: 2,
          marks: 1,
          explanation: "$match filters documents to pass only matching ones to the next pipeline stage.",
        },
        {
          prompt: "Which normal form removes transitive functional dependencies?",
          options: ["1NF", "2NF", "3NF", "BCNF"],
          correctAnswer: 2,
          marks: 1,
          explanation: "Third Normal Form (3NF) eliminates transitive dependencies on the primary key.",
        },
        {
          prompt: "Which index structure is most commonly used by relational databases for range queries?",
          options: ["Hash Index", "B-Tree Index", "Bitmap Index", "Queue Index"],
          correctAnswer: 1,
          marks: 1,
          explanation: "B-Tree / B+Tree indexes keep keys sorted, making range scans very efficient.",
        },
      ],
    },
    {
      title: "Operating Systems & Computer Networks",
      description: "Processes, deadlocks, TCP/UDP, DNS, and core system fundamentals.",
      subject: "Core CS",
      durationMinutes: 20,
      passPercentage: 40,
      negativeMarking: 0.25,
      shuffleQuestions: false,
      shuffleOptions: true,
      requireFullscreen: true,
      requireWebcam: false,
      maxViolations: 3,
      totalMarks: 5,
      status: "published" as const,
      createdBy: admin._id,
      questions: [
        {
          prompt: "Which scheduling algorithm can cause starvation for long processes?",
          options: ["Round Robin", "FIFO", "Shortest Job First (SJF)", "Multilevel with aging"],
          correctAnswer: 2,
          marks: 1,
          explanation: "In SJF, continuous arrival of short jobs can starve longer jobs indefinitely.",
        },
        {
          prompt: "Which protocol provides reliable, ordered, connection-oriented delivery?",
          options: ["UDP", "IP", "TCP", "ICMP"],
          correctAnswer: 2,
          marks: 1,
          explanation: "TCP uses handshakes, sequencing, and acknowledgements for reliable delivery.",
        },
        {
          prompt: "What is the default port number for HTTPS?",
          options: ["22", "80", "443", "8080"],
          correctAnswer: 2,
          marks: 1,
          explanation: "HTTPS uses TCP port 443 by default (HTTP uses 80).",
        },
        {
          prompt: "Which condition is NOT one of the four Coffman conditions for deadlock?",
          options: ["Mutual Exclusion", "Hold and Wait", "Preemption", "Circular Wait"],
          correctAnswer: 2,
          marks: 1,
          explanation: "Deadlock requires NO preemption (resources cannot be forcibly taken away).",
        },
        {
          prompt: "DNS primarily translates domain names into which of the following?",
          options: ["MAC addresses", "IP addresses", "Port numbers", "URL paths"],
          correctAnswer: 1,
          marks: 1,
          explanation: "DNS resolves human-readable domain names to IP addresses (IPv4/IPv6).",
        },
      ],
    },
    {
      title: "Python Programming Essentials",
      description: "Data types, comprehensions, OOP, and exception handling in Python 3.",
      subject: "Programming",
      durationMinutes: 15,
      passPercentage: 40,
      negativeMarking: 0,
      shuffleQuestions: false,
      shuffleOptions: false,
      requireFullscreen: true,
      requireWebcam: false,
      maxViolations: 3,
      totalMarks: 5,
      status: "published" as const,
      createdBy: admin._id,
      questions: [
        {
          prompt: "Which of the following Python data types is immutable?",
          options: ["list", "dict", "set", "tuple"],
          correctAnswer: 3,
          marks: 1,
          explanation: "Tuples cannot be modified after creation, unlike lists, dicts, and sets.",
        },
        {
          prompt: "What is the output of `len({1, 2, 2, 3, 3, 3})` in Python?",
          options: ["6", "3", "4", "Error"],
          correctAnswer: 1,
          marks: 1,
          explanation: "Sets store only unique elements, so {1, 2, 3} has length 3.",
        },
        {
          prompt: "Which keyword is used to handle exceptions in Python?",
          options: ["catch", "except", "handle", "rescue"],
          correctAnswer: 1,
          marks: 1,
          explanation: "Python uses try...except blocks to catch and handle exceptions.",
        },
        {
          prompt: "What does the `//` operator do in Python 3?",
          options: ["Exponentiation", "Modulo", "Floor division", "Bitwise XOR"],
          correctAnswer: 2,
          marks: 1,
          explanation: "// performs floor division and returns the largest integer less than or equal to the quotient.",
        },
        {
          prompt: "Which special method initializes a newly created object in a Python class?",
          options: ["__new__only", "__init__", "__start__", "__create__"],
          correctAnswer: 1,
          marks: 1,
          explanation: "__init__ is the constructor-like initializer method called after object creation.",
        },
      ],
    },
    {
      title: "Aptitude & Logical Reasoning – Placement Prep",
      description: "Quantitative aptitude and logical reasoning mock test with webcam monitoring.",
      subject: "Aptitude",
      durationMinutes: 15,
      passPercentage: 60,
      negativeMarking: 0.25,
      shuffleQuestions: true,
      shuffleOptions: true,
      requireFullscreen: true,
      requireWebcam: true,
      maxViolations: 3,
      totalMarks: 5,
      status: "published" as const,
      createdBy: admin._id,
      questions: [
        {
          prompt: "What is the next number in the series: 2, 6, 12, 20, 30, ...?",
          options: ["36", "40", "42", "44"],
          correctAnswer: 2,
          marks: 1,
          explanation: "Differences increase by 2 (+4, +6, +8, +10, +12). So 30 + 12 = 42.",
        },
        {
          prompt: "If a train travels 120 km in 2 hours, what is its average speed?",
          options: ["50 km/h", "60 km/h", "70 km/h", "80 km/h"],
          correctAnswer: 1,
          marks: 1,
          explanation: "Speed = Distance / Time = 120 / 2 = 60 km/h.",
        },
        {
          prompt: "If 5 workers complete a task in 10 days, how many days will 10 workers take?",
          options: ["20 days", "10 days", "5 days", "2 days"],
          correctAnswer: 2,
          marks: 1,
          explanation: "Total work = 5 × 10 = 50 worker-days. With 10 workers, 50 / 10 = 5 days.",
        },
        {
          prompt: "A product priced at ₹500 gets a 20% discount. What is the final price?",
          options: ["₹380", "₹400", "₹420", "₹450"],
          correctAnswer: 1,
          marks: 1,
          explanation: "20% of 500 is 100. Final price = 500 - 100 = ₹400.",
        },
        {
          prompt: "Find the odd one out: 2, 3, 5, 9, 11",
          options: ["2", "5", "9", "11"],
          correctAnswer: 2,
          marks: 1,
          explanation: "9 is composite (3×3); all other numbers in the list are prime.",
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
