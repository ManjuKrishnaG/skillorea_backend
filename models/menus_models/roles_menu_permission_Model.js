import mongoose from 'mongoose';

const rolesMenuPermissionSchema = new mongoose.Schema(
    {
        userId: { 
            type:String, 
            required: true
        },
        menuId: { 
            type: mongoose.Schema.Types.ObjectId, 
            ref: 'Menu', 
            required: true,
        }, // Links to the menu item
        active : { 
            type: Boolean, 
            default : false
        }
    },
    { timestamps: true } // Adds `createdAt` and `updatedAt` fields
);

export default mongoose.model('RolesMenuPermission', rolesMenuPermissionSchema);
