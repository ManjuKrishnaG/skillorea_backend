import Redis from "ioredis";
import dotenv from "dotenv";
 
dotenv.config();
 
let redis = null;
 
if (process.env.NODE_ENV !== "development") {
 
 
  redis = new Redis({
    host: process.env.REDIS_HOST,
    port: Number(process.env.REDIS_PORT),
      tls: {},
    connectTimeout: 5000,
  });
 
  redis.on("connect", () => {
    console.log("✅ Redis connected");
  });
 
  redis.on("ready", () => {
    console.log("🚀 Redis ready to use");
  });
 
  redis.on("error", (err) => {
    console.error("❌ Redis connection error:", err);
  });
 
  redis.on("close", () => {
    console.warn("🔌 Redis connection closed");
  });
 
  redis.on("reconnecting", () => {
    console.log("🔄 Redis reconnecting...");
  });
 
  redis.ping()
    .then((res) => {
      console.log("📶 Redis ping response:", res); // "PONG"
    })
    .catch((err) => {
      console.error("❌ Redis ping failed:", err);
    });
 
} else {
  console.log("⏭️ Redis client not initialized in local dev environment.");
  redis = {
    get: async () => null,
    set: async () => null,
  };
}
 
export default redis;