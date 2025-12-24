import mongoose from "mongoose";


const schoolSchema = new mongoose.Schema({
    school_name: { type: String, required: true, unique: true },
    country_id: { type: String, required: true },
    country_name: { type: String, required: true },
    state_id: { type: String, required: true },
    state_name: { type: String, required: true },
    city_id: { type: String, required: true },
    city_name: { type: String, required: true },
    school_address: { type: String,  },
    board_name:{ type: String,  },
    status: { type: Number, required: true, enum: [1, 2, 3],default: 1},    
    school_type: {
        type: String,
        enum: ['default', 'custom'],
        default: 'default',
        }
}, { timestamps: true });

export default mongoose.model("School_list", schoolSchema);