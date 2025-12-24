import mongoose from 'mongoose';

const appversionSchema = new mongoose.Schema({
  ios_version: {
    type: String,
    required: true
  },
  android_version: {
    type: String,
    required: true
  },
  force_update: {
    type: Boolean,
    default: false
  },
  title_message: {
    type: String,
    required: true
  },
  body_message: {
    type: String,
    required: true
  },
  created_at: {
    type: Date,
    default: Date.now
  },
  updated_at: {
    type: Date,
    default: Date.now
  }
});

appversionSchema.pre('save', function(next) {
  this.updated_at = Date.now();
  next();
});

const Version = mongoose.model('appVersion', appversionSchema);

export default Version;