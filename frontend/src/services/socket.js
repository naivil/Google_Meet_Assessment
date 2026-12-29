import { io } from "socket.io-client";

let socket = null;

export const connectSocket = (userId) => {
  if (socket && socket.connected) return socket;

  if (socket) {
    socket.disconnect();
  }

  socket = io(import.meta.env.VITE_API_URL || "http://localhost:5000", {
    auth: { userId },
    transports: ["websocket", "polling"],
  });

  return socket;
};

export const getSocket = () => socket;

export const disconnectSocket = (userId) => {
  if (socket) {
    if (userId) socket.emit("user_logout", userId);
    socket.disconnect();
    socket = null;
  }
};
