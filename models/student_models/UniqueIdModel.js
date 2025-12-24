import mongoose from "mongoose";

const uniqueIdSchema = new mongoose.Schema({
  name: { type: String, required: true },
  sequence: { type: Number, default: 1000 },
});

const UniqueIdModel = mongoose.model("UniqueIdModel", uniqueIdSchema);
export default UniqueIdModel;
