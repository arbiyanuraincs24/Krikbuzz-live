import WebSocket from "ws";

const ws = new WebSocket( 
 "ws://localhost:5000/ws?matchId=krikbuzz-demo-live&since=1"
);

ws.on("open", () => {
  console.log("Connected to Krikbuzz Live WebSocket");
});

ws.on("message", (data) => {
  console.log("MESSAGE RECEIVED:");
  console.log(JSON.stringify(JSON.parse(data.toString()), null, 2));
});

ws.on("error", (error) => {
  console.error("WebSocket error:", error.message);
});

ws.on("close", (code, reason) => {
  console.log("Connection closed");
  console.log("Close code:", code);
  console.log("Close reason:", reason.toString() || "(empty)");
});