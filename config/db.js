import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config({ path: "./env/.env.example" });

export const connectDB = async () => {
  try {
    const mongoURI = process.env.MONGO_URI;
  
    if (!mongoURI) {
      throw new Error("Mongo URI not found in environment variables");
    }

    await mongoose.connect(mongoURI);
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
};
