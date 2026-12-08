import { connectDB } from "./config/database.js";

const PORT = process.env.PORT || 3000;

try {
  await connectDB();

  const { default: app } = await import("./app.js");

  app.listen(PORT, () => {
    console.log(`Listening on http://localhost:${PORT}`);
  });
} catch (error) {
  console.error("Failed to connect to MongoDB:", error.message);
  process.exitCode = 1;
}
