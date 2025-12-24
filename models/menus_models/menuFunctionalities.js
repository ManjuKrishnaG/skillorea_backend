import mongoose from 'mongoose';

const userPermissionfunctionalitySchema = new mongoose.Schema({
  functionalityname: {
    type: String,
    required: true,
  },
  menuId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Menu',
    required: true,
  },
  status: {
    type: Number,
    enum: [1, 2, 3],
    default: 1,
  }
}, {
  timeStamps: true
});

const UserPermissionFunctionality = mongoose.model('MenuFunctionality', userPermissionfunctionalitySchema);

export default UserPermissionFunctionality; 