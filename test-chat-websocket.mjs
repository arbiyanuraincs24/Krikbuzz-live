
import WebSocket from "./server/node_modules/ws/wrapper.mjs";

const matchId = "krikbuzz-demo-live";

const socket = new WebSocket(
  `ws://localhost:5000/ws?matchId=${matchId}&since=0`
);

socket.on("open", () => {
  console.log("Connected to Krikbuzz Live WebSocket");
  console.log("Waiting for chat messages...");
});

socket.on("message", (data) => {
  const event = JSON.parse(data.toString());

  if (event.type === "chat") {
    console.log("\nREAL-TIME CHAT RECEIVED!");
    console.log("Username:", event.message.user.name);
    console.log("Message:", event.message.text);
  }

  if (event.type === "ball") {
    console.log("Ball event received:", event.seq);
  }
});

socket.on("error", (error) => {
  console.error("WebSocket error:", error.message);
});

socket.on("close", () => {
  console.log("WebSocket connection closed");
});
