import { io, type Socket } from "socket.io-client";

const SOCKET_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(
  /\/api\/?$/,
  ""
);

export function createExamSocket(): Socket {
  const token = localStorage.getItem("eg_token") || "";
  return io(SOCKET_URL, {
    auth: { token },
    transports: ["websocket", "polling"],
  });
}
