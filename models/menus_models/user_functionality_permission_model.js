import mongoose from 'mongoose';

const userFunctionalityPermissionSchema = new mongoose.Schema(
    {
        userId: {
            type: String,
            required: true
        },
        functionality_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'MenuFunctionality',
            required: true,
        }, // Links to the menu item
        menuId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Menu',
            required: true,
        },
        active: {
            type: Boolean,
            default: false
        }
    },
    { timestamps: true } // Adds `createdAt` and `updatedAt` fields
);

export default mongoose.model('User_functionality_permission', userFunctionalityPermissionSchema);
