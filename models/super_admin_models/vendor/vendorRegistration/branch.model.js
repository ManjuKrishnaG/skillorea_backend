import mongoose from "mongoose";

const branchSchema = new mongoose.Schema(
  {
    vendor_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "vendor_mou",
      required: true,
    },
    branch_name: {
      type: String,
      required: true,
      trim: true,
    },
    available_days: {
      type: [String],
      required: true,
      enum: ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"],
      validate: {
        validator: function (v) {
          return v && v.length > 0;
        },
        message: "available_days must contain at least one day",
      },
    },
    mobile_number: {
      type: String,
      required: true,
      trim: true,
      match: /^[0-9]{10}$/,
    },
    address: {
      type: String,
      required: true,
      trim: true,
    },
    locality: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Locality",
      required: true,
    },
    city: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Districts",
      required: true,
    },
    state: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "states",
      required: true,
    },
    pincode: {
      type: String,
      required: true,
      trim: true,
      match: /^[0-9]{6}$/,
    },
    latitude: {
      type: Number,
      required: true,
      min: -90,
      max: 90,
    },
    longitude: {
      type: Number,
      required: true,
      min: -180,
      max: 180,
    },
    location: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
      },
    },

    // ✅ NEW FIELD: true if lat/lng are set, false otherwise
    is_coordinates_available: {
      type: Boolean,
      default: false,
    },

    closure_type: {
      type: String,
      enum: ["single_day", "temporary", "indefinite"],
      default: null,
    },
    closure_start_date: {
      type: String,
      default: null,
    },
    closure_end_date: {
      type: String,
      default: null,
    },
    open_time: {
      type: String,
      required: true,
      validate: {
        validator: function (v) {
          return /^(0[1-9]|1[0-2]):[0-5][0-9]\s?(AM|PM)$/i.test(v);
        },
        message: (props) =>
          `${props.value} is not a valid 12-hour time (expected hh:mm AM/PM)`,
      },
    },
    close_time: {
      type: String,
      required: true,
      validate: {
        validator: function (v) {
          return /^(0[1-9]|1[0-2]):[0-5][0-9]\s?(AM|PM)$/i.test(v);
        },
        message: (props) =>
          `${props.value} is not a valid 12-hour time (expected hh:mm AM/PM)`,
      },
    },
    status: {
      type: Number,
      default: 1,
    },
  },
  { timestamps: true }
);

// 🔥 Auto-set location & coordinate flag
branchSchema.pre("save", function (next) {
  if (this.latitude && this.longitude) {
    this.location = {
      type: "Point",
      coordinates: [this.longitude, this.latitude],
    };
    this.is_coordinates_available = true; // ✅ set true
  } else {
    this.is_coordinates_available = false; // ✅ set false
  }
  next();
});

// 🧭 2dsphere index for geo queries
branchSchema.index({ location: "2dsphere" });

export default mongoose.model("Branch", branchSchema);


// import mongoose from "mongoose";

// const branchSchema = new mongoose.Schema(
//   {
//     vendor_id: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "vendor_mou", // Reference to Vendor MoU collection
//       required: true,
//     },
//     branch_name: {
//       type: String,
//       required: true,
//       trim: true,
//     },
//     available_days: {
//       type: [String],
//       required: true,
//       validate: {
//         validator: function (v) {
//           return v && v.length > 0; // Ensure array is not empty
//         },
//         message: "available_days must contain at least one day",
//       },
//       enum: ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"], // Restrict values
//     },
//     mobile_number: {
//       type: String,
//       required: true,
//       trim: true,
//       match: /^[0-9]{10}$/, // 10-digit mobile number
//     },
//     address: {
//       type: String,
//       required: true,
//       trim: true,
//     },
//     locality: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "Locality",
//       required: true,
//     },
//     city: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "District",
//       required: true,
//     },
//     state: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "states",
//       required: true,
//     },
//     pincode: {
//       type: String,
//       required: true,
//       trim: true,
//       match: /^[0-9]{6}$/, // 6-digit pincode
//     },
//     latitude: {
//       type: Number,
//       required: true,
//       min: -90,
//       max: 90,
//     },
//     longitude: {
//       type: Number,
//       required: true,
//       min: -180,
//       max: 180,
//     },
//     closure_type: {
//       type: String,
//       enum: ["single_day", "temporary", "indefinite"],
//       default: null,
//     },
//     closure_start_date: {
//       type: String,
//       default: null,
//     },
//     closure_end_date: {
//       type: String,
//       default: null,
//     },
//     open_time: {
//       type: String,
//       required: true,
//       validate: {
//         validator: function (v) {
//           return /^(0[1-9]|1[0-2]):[0-5][0-9]\s?(AM|PM)$/i.test(v);
//         },
//         message: (props) =>
//           `${props.value} is not a valid 12-hour time (expected hh:mm AM/PM)`,
//       },
//     },
//     close_time: {
//       type: String,
//       required: true,
//       validate: {
//         validator: function (v) {
//           return /^(0[1-9]|1[0-2]):[0-5][0-9]\s?(AM|PM)$/i.test(v);
//         },
//         message: (props) =>
//           `${props.value} is not a valid 12-hour time (expected hh:mm AM/PM)`,
//       },
//     },
//     status: {
//       type: Number,
//       default: 1,
//     },
//   },
//   { timestamps: true }
// );

// export default mongoose.model("Branch", branchSchema);
