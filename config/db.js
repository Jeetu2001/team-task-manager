const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

let memoryServer;

const startMemoryMongo = async (reason) => {
  memoryServer = await MongoMemoryServer.create({
    instance: {
      dbName: "team-task-manager",
    },
  });

  const memoryUri = memoryServer.getUri();
  console.warn(`${reason} Using local in-memory MongoDB instead.`);
  return memoryUri;
};

const connectDB = async () => {
  let mongoUri = process.env.MONGO_URI;

  if (!mongoUri && process.env.NODE_ENV === "production") {
    throw new Error("MONGO_URI is missing. Set it before running in production.");
  }

  if (!mongoUri) {
    mongoUri = await startMemoryMongo("MONGO_URI not provided.");
  }

  mongoose.set("strictQuery", true);
  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 4000,
    });
  } catch (error) {
    const canFallback = process.env.NODE_ENV !== "production" && mongoUri === process.env.MONGO_URI;

    if (!canFallback) {
      throw error;
    }

    mongoUri = await startMemoryMongo(
      `Could not connect to configured MongoDB at ${process.env.MONGO_URI}.`
    );
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 4000,
    });
  }

  console.log("MongoDB connected");
};

const stopMemoryServer = async () => {
  if (memoryServer) {
    await memoryServer.stop();
  }
};

process.on("SIGINT", async () => {
  await stopMemoryServer();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  await stopMemoryServer();
  process.exit(0);
});

module.exports = connectDB;
