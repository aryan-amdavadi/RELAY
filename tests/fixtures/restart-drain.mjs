// Used only in the local restart fixture. Chromium can preconnect without
// sending a request, so the HTTP keep-alive timer never starts on a socket.
// The test leaves both documents before signaling the production CLI.
import { subscribe } from "node:diagnostics_channel";
import { Server } from "node:http";

if (process.env.RELAY_TARGET !== "test") throw Error("Test process only");
const servers = new Set();
subscribe("http.server.request.start", ({ server }) => {
  if (server instanceof Server) servers.add(server);
});
process.once("SIGTERM", () => {
  // Let the CLI stop accepting connections and perform its normal cleanup.
  setTimeout(() => {
    for (const server of servers) {
      if (!server.listening) server.closeAllConnections();
    }
  }, 1000).unref();
});
