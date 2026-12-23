import { io } from "socket.io-client";
import { SOCKET_BASE_URL } from "@/utils/runtimeConfig";

const socket = io(SOCKET_BASE_URL, {
  transports: ["websocket"],
  autoConnect: true
});

export default socket;
