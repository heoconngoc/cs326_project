import { connectDB } from "./config/database.js";

const PORT = process.env.PORT || 3000;

try {
  await connectDB();

  // Load the app only after MongoDB is reachable. connect-mongo opens its own
  // connection when app.js is imported; if MongoDB is down, that rejection
  // crashed the process with a raw stack trace before the message below.
  const { default: app } = await import("./app.js");

  app.listen(PORT, () => {
    console.log(`Listening on http://localhost:${PORT}`);
  });
} catch (error) {
  console.error("Failed to connect to MongoDB:", error.message);
  process.exitCode = 1;
}
