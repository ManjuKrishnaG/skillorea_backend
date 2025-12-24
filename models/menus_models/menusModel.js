import mongoose from 'mongoose';

const branchMenuSchema = new mongoose.Schema({
  title: { type: String },
  route: { type: String, default: '' }, // Prevent null duplication
  icon: { type: String },
  status: {
    type: Number,
    enum: [1, 2, 3],
    default: 1
  },
  type: {
    type: String,
    required: false
  },
  order: {
    type: Number,
    default: 0
  }
});

const subMenuSchema = new mongoose.Schema({
  title: { type: String },
  route: { type: String, default: '' }, // Prevent null duplication
  icon: { type: String },
  type: {
    type: String,
    required: false
  },
  branches: [branchMenuSchema],
  status: {
    type: Number,
    enum: [1, 2, 3],
    default: 1
  },
  order: {
    type: Number,
    default: 0
  }
});

const menuSchema = new mongoose.Schema({
  title: { type: String, required: true },
  icon: { type: String },
  route: { type: String, default: '' },
  submenus: [subMenuSchema],
  roleId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Roles',
    required: true
  },
  type: {
    type: String,
    required: false
  },
  roleName: { type: String },
  status: {
    type: Number,
    enum: [1, 2, 3],
    default: 1
  },
  order: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

const Menu = mongoose.model('Menu', menuSchema);
export default Menu;