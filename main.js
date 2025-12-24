import { startServer } from "./server/Server.js";
import { connectDB } from "./config/db.js";

// Connect to the database and start the server
(async () => {
  await connectDB();
  startServer();
})();
