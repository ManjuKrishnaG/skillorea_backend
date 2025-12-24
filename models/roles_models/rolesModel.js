import mongoose from 'mongoose';

const rolesSchema = new mongoose.Schema(
    {       
        role_name: { type: String, required: true, unique: true },
        status: { type: Number, required: true, enum: [1, 2, 3], default: 1 },
    },
    { timestamps: true }
);

export default mongoose.model('Roles', rolesSchema);

