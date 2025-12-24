import mongoose from 'mongoose';

const menuCategorySchema = new mongoose.Schema(
{
        name: { 
            type: String, 
            required: true, 
            unique: true, 
            trim: true 
        }, // Name of the category (e.g., Dashboard, Reports, Settings)
        description: { 
            type: String, 
            trim: true 
        }, // Optional description for the category
        created_by: { 
            type: mongoose.Schema.Types.ObjectId,             
            required: true 
        }, // Tracks who created this category
        is_active: { 
            type: Boolean, 
            default: true 
        }, // Indicates if the category is active or not
        status:{type:Number, required:true, enum:[1,2,3], default:1},

    },
    { timestamps: true } // Automatically adds `createdAt` and `updatedAt` fields
);

export default mongoose.model('Menu_Category', menuCategorySchema);
