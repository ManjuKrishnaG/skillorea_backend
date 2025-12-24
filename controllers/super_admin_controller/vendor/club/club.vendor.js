import Vendorclub from "../../../../models/super_admin_models/vendor/club/club.model.js";
import Vendor from "../../../../models/super_admin_models/vendor/vendorRegistration/vendor.model.js"
import Student from "../../../../models/student_models/studentModel.js"
import Category from "../../../../models/super_admin_models/vendor/category.model.js";
import Booking from "../../../../models/super_admin_models/vendor/club/bookingclub.model.js";
import localityModel from "../../../../models/super_admin_models/vendor/vendorRegistration/locality.model.js";
import { sendEmail } from "../../../../utils/sendEmail.js";
import mainCategory from "../../../../models/super_admin_models/vendor/vendorcategory.model.js"
import Slot from "../../../../models/super_admin_models/vendor/club/slot.model.js"
import moment from 'moment';
import mongoose from "mongoose";
import { v4 as uuidv4 } from "uuid";
import CreditPoints from "../../../../models/super_admin_models/doctor/studentCredit.model.js";
import cityModel from "../../../../models/CityModel.js"
import sendNotification from "../../../../config/notification.js"
import VendorMou from "../../../../models/super_admin_models/vendor/mou/mou.model.js";
import VendorBranch from "../../../../models/super_admin_models/vendor/vendorRegistration/branch.model.js";
import axios from "axios";
// import branch from "../../../../models/super_admin_models/vendor/vendorRegistration/branch.model.js";
// import branchModel from "../../../../models/super_admin_models/vendor/vendorRegistration/branch.model.js";



const getDistance = (lat1, lng1, lat2, lng2) => {
  const R = 6371;
  const toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand
} from "@aws-sdk/client-s3";
import { SNSClient, PublishCommand } from "@aws-sdk/client-sns";

import path from "path";
import Locality from "../../../../models/super_admin_models/vendor/vendorRegistration/locality.model.js";
import CityModel from "../../../../models/CityModel.js";
import { log } from "console";
import RewardPoints from "../../../../models/Test_Model/rewardPoints.js";
import studentModel from "../../../../models/student_models/studentModel.js";


const snsClient = new SNSClient({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.COGNITO_AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.COGNITO_AWS_SECRET_ACCESS_KEY,
  },
});


import { TranslationServiceClient } from "@google-cloud/translate";
import branchModel from "../../../../models/super_admin_models/vendor/vendorRegistration/branch.model.js";


const credentials = JSON.parse(
  Buffer.from(process.env.GOOGLE_SERVICE_ACCOUNT_KEY_BASE64, "base64").toString("utf8")
);

// Create a TranslationServiceClient instance with explicit authentication
const translationClient = new TranslationServiceClient({ credentials });

const sendSMS = async (phoneNumber, message) => {
  try {
    const params = {
      Message: message,
      PhoneNumber: phoneNumber,
    };

    const command = new PublishCommand(params);
    const response = await snsClient.send(command);
  } catch (error) {
    console.error("Error sending SMS:", error);
  }
};

const generateBookingId = () => {
  const timestamp = Date.now().toString().slice(-6); // last 6 digits of timestamp
  const random = Math.floor(100000 + Math.random() * 900000); // 6-digit random number
  return `#${timestamp}${random}`;
};

const generateOtp = () => Math.floor(1000 + Math.random() * 9000).toString();




export const readGamesvendor = async (req, res) => {
  try {
    const { category_id } = req.body;

    if (!category_id) {
      return res.status(400).json({ statusCode: 400, message: "category_id is required" });
    }

    const category = await Category.find({ category_id: category_id }).lean();

    if (!category || category.length === 0) {
      return res.status(404).json({ statusCode: 404, message: "No category found" });
    }

    return res.status(200).json({
      statusCode: 201,
      message: "Category data fetched successfully",
      data: category,
    });

  } catch (error) {
    console.error("Error reading games:", error);
    res.status(500).json({ statusCode: 500, message: "Internal Server Error", error: error.message });
  }
};

export const readAcademyDetailsVendor = async (req, res) => {
  try {
    const { vendor_id, category_id, subcategory_id, academy_id } = req.body;

    if (!vendor_id) {
      return res.status(404).json({
        statusCode: 404,
        message: "vendor_id is required",
      });
    }

    const categoryData = await Vendorclub.findOne({
      vendor_id,
      category_id,
      subcategory_id,
      _id: academy_id,
    }).lean();

    if (!categoryData) {
      return res.status(404).json({
        statusCode: 404,
        message: "No data found",
      });
    }

    const vendor = await VendorMou.findById(vendor_id).lean();
    if (!vendor) {
      return res.status(404).json({
        statusCode: 404,
        message: "Vendor not found",
      });
    }

    // 🔹 Fetch branch details
    let branch_name = null;
    let branchOpenTime = null;
    let branchCloseTime = null;
    let branchLocality = null;
    let branchAddress = null;
    let locality_name = null;

    if (categoryData?.branch_id) {
      const branchData = await branchModel
        .findById(categoryData.branch_id)
        .select("branch_name open_time close_time locality address")
        .lean();

      if (branchData) {
        branch_name = branchData.branch_name;
        branchOpenTime = branchData.open_time;
        branchCloseTime = branchData.close_time;
        branchLocality = branchData.locality;
        branchAddress = branchData.address;

        if (branchLocality) {
          const localityData = await Locality.findById(branchLocality).lean();
          locality_name = localityData?.locality_name || null;
        }
      }
    }

    // 🔹 Fetch category & subcategory names
    const [cat, subcat] = await Promise.all([
      category_id
        ? mainCategory.findById(category_id).select("category_name").lean()
        : null,
      subcategory_id
        ? Category.findById(subcategory_id)
          .select("subcategory_name")
          .lean()
        : null,
    ]);

    const categoryName = cat?.category_name || null;
    const subcategoryName = subcat?.subcategory_name || null;

    // 🔹 Booking status logic
    const bookings = await Booking.find({
      academy_id: academy_id,
    }).select("booking_status");

    let booking_status = 0; // default
    if (bookings.length > 0) {
      const allStatuses = bookings.map((b) => b.booking_status);
      if (allStatuses.includes(1)) {
        booking_status = 1; // if any booking has status 1
      } else {
        // majority from remaining
        const countMap = allStatuses.reduce((acc, s) => {
          acc[s] = (acc[s] || 0) + 1;
          return acc;
        }, {});
        const majorityStatus = Object.entries(countMap).sort(
          (a, b) => b[1] - a[1]
        )[0][0];
        booking_status = Number(majorityStatus);
      }
    }

    // 🔹 Final response
    const response = {
      statusCode: 201,
      message: "Data retrieved successfully",
      data: {
        academy_name: vendor.academy_name || "",
        address: branchAddress || "",
        amenities: Array.isArray(categoryData?.amenities)
          ? categoryData.amenities
          : [],
        available_days: categoryData?.available_days || [],
        academy_id: categoryData?._id || null,
        locality: branchLocality || null,
        locality_name,
        branch_id: categoryData?.branch_id || null,
        branch_name,
        academy_sub_images: categoryData?.academy_sub_images || [],
        academy_image: categoryData?.academy_image || null,
        open_time: branchOpenTime || null,
        close_time: branchCloseTime || null,
        description: categoryData?.description || "",
        shop_time: vendor.shop_time,
        academy_amount: categoryData?.club_amount
          ? `Rs.${parseFloat(categoryData.club_amount).toFixed(2)}`
          : "Rs.0.00",
        max_participants: categoryData?.max_participants || null,
        category_id: category_id || null,
        category_name: categoryName,
        subcategory_id: subcategory_id || null,
        subcategory_name: subcategoryName,
        booking_status, // ✅ Added field
      },
    };

    res.status(201).json(response);
  } catch (error) {
    console.error("Error in readAcademyDetailsVendor:", error);
    res.status(500).json({
      statusCode: 500,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};



// export const readAcademyDetailsVendor = async (req, res) => {
//   try {
//     const { vendor_id, category_id, subcategory_id, academy_id } = req.body;

//     if (!vendor_id) {
//       return res.status(404).json({
//         statusCode: 404,
//         message: "vendor_id is required"
//       });
//     }

//     const categoryData = await Vendorclub.findOne({
//       vendor_id,
//       category_id,
//       subcategory_id,
//       _id: academy_id
//     }).lean();

//     const vendor = await VendorMou.findOne({ _id: vendor_id }).lean();

//     if (!vendor) {
//       return res.status(404).json({
//         statusCode: 404,
//         message: "Vendor not found"
//       });
//     }

//     let branch_name = null;
//     let branchOpenTime = null;
//     let branchCloseTime = null;
//     let branchLocality = null;
//     let branchAddress = null;
//     let locality_name = null;

//     if (categoryData?.branch_id) {
//       const branchData = await branchModel
//         .findById(categoryData.branch_id)
//         .select("branch_name open_time close_time locality address")
//         .lean();

//       branch_name = branchData?.branch_name || null;
//       branchOpenTime = branchData?.open_time || null;
//       branchCloseTime = branchData?.close_time || null;
//       branchLocality = branchData?.locality || null;   // ✅ from branch
//       branchAddress = branchData?.address || null;     // ✅ from branch

//       if (branchLocality) {
//         const localityData = await Locality.findById(branchLocality).lean();
//         locality_name = localityData?.locality_name || null;
//       }
//     }

//     // 🔹 Fetch category & subcategory names
//     let categoryName = null;
//     if (category_id) {
//       const cat = await mainCategory.findById(category_id).select("category_name").lean();
//       categoryName = cat?.category_name || null;
//     }

//     let subcategoryName = null;
//     if (subcategory_id) {
//       const subcat = await Category.findById(subcategory_id).select("subcategory_name").lean();
//       subcategoryName = subcat?.subcategory_name || null;
//     }

//     const response = {
//       statusCode: categoryData ? 201 : 404,
//       message: categoryData ? "Data retrieved successfully" : "No data found",
//       data: {
//         academy_name: vendor.academy_name || "",
//         address: branchAddress || "",                 // ✅ from branch
//         amenities: Array.isArray(categoryData?.amenities) ? categoryData.amenities : [],
//         available_days: categoryData?.available_days || [],
//         academy_id: categoryData?._id || null,
//         locality: branchLocality || null,             // ✅ from branch
//         locality_name,
//         branch_id: categoryData?.branch_id || null,
//         branch_name,
//         academy_sub_images: categoryData?.academy_sub_images || [],
//         academy_image: categoryData?.academy_image || null,

//         open_time: branchOpenTime || null,            // ✅ from branch
//         close_time: branchCloseTime || null,          // ✅ from branch

//         description: categoryData?.description || "",
//         shop_time: vendor.shop_time,
//         academy_amount: categoryData?.club_amount
//           ? `Rs.${parseFloat(categoryData.club_amount).toFixed(2)}`
//           : "Rs.0.00",
//         max_participants: categoryData?.max_participants || null,

//         category_id: category_id || null,
//         category_name: categoryName,
//         subcategory_id: subcategory_id || null,
//         subcategory_name: subcategoryName
//       }
//     };

//     res.status(response.statusCode).json(response);
//   } catch (error) {
//     console.error("Error in readAcademyDetails:", error);
//     res.status(500).json({
//       statusCode: 500,
//       message: "Internal Server Error"
//     });
//   }
// };

// export const nearby_locality_tiered = async (req, res) => {
//   try {
//     const { locality_id } = req.body;

//     if (!locality_id) {
//       return res.status(400).json({
//         status: "error",
//         statusCode: 400,
//         message: "Locality ID is required",
//       });
//     }

//     const targetLocality = await Locality.findById(locality_id);
//     if (!targetLocality) {
//       return res.status(404).json({
//         status: "error",
//         statusCode: 404,
//         message: "Locality not found",
//       });
//     }

//     // Get all branches in this city
//     const allBranches = await VendorBranch.find({
//       status: 1,
//       locality: targetLocality.city,
//     });

//     if (!allBranches.length) {
//       return res.status(404).json({
//         status: "error",
//         statusCode: 404,
//         message: "No branches available in this city",
//       });
//     }

//     // Tiered radius search
//     const radii = [2, 5, 10]; // km
//     let nearbyBranches = [];
//     let radiusUsed = 0;

//     for (let radius of radii) {
//       nearbyBranches = allBranches
//         .map((b) => {
//           const distance = getDistance(
//             targetLocality.latitude,
//             targetLocality.longitude,
//             b.latitude,
//             b.longitude
//           );
//           return { branch: b, distance };
//         })
//         .filter((b) => b.distance <= radius)
//         .sort((a, b) => a.distance - b.distance);

//       if (nearbyBranches.length > 0) {
//         radiusUsed = radius;
//         break;
//       }
//     }

//     if (!nearbyBranches.length) {
//       return res.status(404).json({
//         status: "error",
//         statusCode: 404,
//         message: "No nearby branches found within 10 km radius",
//       });
//     }

//     // Filter branches having clubs
//     const branchIds = nearbyBranches.map((b) => b.branch._id);
//     const clubs = await VendorClubs.find({ branch_id: { $in: branchIds } });

//     const branchesWithClubs = nearbyBranches
//       .filter((b) =>
//         clubs.some(
//           (c) => c.branch_id.toString() === b.branch._id.toString()
//         )
//       )
//       .map((b) => b.branch);

//     if (!branchesWithClubs.length) {
//       return res.status(404).json({
//         status: "error",
//         statusCode: 404,
//         message: `No branches with clubs found within ${radiusUsed} km radius`,
//       });
//     }

//     // Collect unique localities from those branches
//     const localityIds = [
//       ...new Set(branchesWithClubs.map((b) => b.locality.toString())),
//     ];

//     const nearbyLocalities = await Locality.find({
//       _id: { $in: localityIds },
//     }).sort({ locality_name: 1 });

//     return res.status(200).json({
//       status: "success",
//       statusCode: 200,
//       message: `Nearby localities with clubs within ${radiusUsed} km retrieved`,
//       radius_used_km: radiusUsed,
//       data: nearbyLocalities,
//     });
//   } catch (error) {
//     console.error("Error in nearby_locality_tiered:", error);
//     return res.status(500).json({
//       status: "error",
//       statusCode: 500,
//       message: "Internal server error",
//       error: error.message || error,
//     });
//   }
// };

// export const nearby_locality_tiered = async (req, res) => {
//   try {
//     const { locality_id } = req.body;

//     if (!locality_id) {
//       return res.status(400).json({
//         status: "error",
//         statusCode: 400,
//         message: "Locality ID is required",
//       });
//     }

//     // 🔍 Get target locality
//     const locality = await Locality.findById(locality_id);
//     if (!locality) {
//       return res.status(404).json({
//         status: "error",
//         statusCode: 404,
//         message: "Locality not found",
//       });
//     }

//     // 🔍 Get branches in that locality
//     const branches = await VendorBranch.find({ locality: locality_id, status: 1 });

//     if (branches.length > 0) {
//       const branchIds = branches.map((b) => b._id);
//       const vendorClub = await Vendorclub.findOne({ branch_id: { $in: branchIds } });

//       if (vendorClub) {
//         return res.status(200).json({
//           status: "success",
//           statusCode: 201,
//           message: "Locality has clubs",
//           data: [locality],
//         });
//       }
//     }

//     // 🔍 If no clubs → find nearest locality (based on distance)
//     const allBranches = await VendorBranch.find({
//       status: 1,
//       "location.coordinates": { $exists: true },
//     });

//     if (!allBranches.length) {
//       return res.status(404).json({
//         status: "error",
//         statusCode: 404,
//         message: "No branches available",
//       });
//     }

//     // 📍 Get target coords (use this locality's branch if exists, else first branch globally)
//     let targetCoords =
//       branches.length > 0
//         ? [branches[0].longitude, branches[0].latitude]
//         : [allBranches[0].longitude, allBranches[0].latitude];

//     let nearestBranch = null;
//     let minDistance = Infinity;

//     allBranches.forEach((b) => {
//       const [lng1, lat1] = targetCoords;
//       const [lng2, lat2] = [b.longitude, b.latitude];
//       const dist = Math.sqrt((lng1 - lng2) ** 2 + (lat1 - lat2) ** 2);
//       if (dist < minDistance) {
//         minDistance = dist;
//         nearestBranch = b;
//       }
//     });

//     const nearestLocality = await Locality.findById(nearestBranch.locality);
//     return res.status(200).json({
//       status: "success",
//       statusCode: 201,
//       message: "Nearest locality retrieved",
//       data: [nearestLocality],
//     });
//   } catch (error) {
//     console.error("Error in locality_with_clubs:", error);
//     return res.status(500).json({
//       status: "error",
//       statusCode: 500,
//       message: "Internal server error",
//       error: error.message || error,
//     });
//   }
// };


// export const nearby_locality_tiered = async (req, res) => {
//   try {
//     const { address, category_id, subcategory_id, locality_id } = req.body;


//     // 2️⃣ Find branches in selected locality (if given)
//     let branches = [];
//     if (locality_id) {
//       branches = await VendorBranch.find({ locality: locality_id, status: 1 });
//     }

//     // 3️⃣ Filter clubs by category/subcategory
//     let branchIds = branches.map((b) => b._id);
//     let clubs = await Vendorclub.find({
//       branch_id: { $in: branchIds },
//       category_id,
//       subcategory_id,
//     });

//     // 4️⃣ If no clubs in selected locality → find nearest branches
//     if (!clubs.length && latitude && longitude) {
//       const coords = [parseFloat(longitude), parseFloat(latitude)];
//       const nearbyBranches = await VendorBranch.find({
//         status: 1,
//         location: {
//           $near: { $geometry: { type: "Point", coordinates: coords }, $maxDistance: 10000 }, // 10 km radius
//         },
//       });

//       if (!nearbyBranches.length) {
//         return res.status(404).json({ statusCode: 404, message: "No clubs found nearby" });
//       }

//       branchIds = nearbyBranches.map((b) => b._id);
//       clubs = await Vendorclub.find({
//         branch_id: { $in: branchIds },
//         category_id,
//         subcategory_id,
//       });
//     }

//     if (!clubs.length) {
//       return res.status(404).json({ statusCode: 404, message: "No clubs found for this category/subcategory" });
//     }

//     // 5️⃣ Prepare response
//     const results = await Promise.all(
//       clubs.map(async (club) => {
//         const branch = await VendorBranch.findById(club.branch_id).lean();
//         const vendor = await VendorMou.findById(club.vendor_id).select("_id academy_name").lean();
//         return {
//           academy_id: club._id,
//           vendor_id: club.vendor_id,
//           academy_name: vendor?.academy_name || null,
//           branch_address: branch?.address || null,
//           branch_locality: branch?.locality || null,
//           slot_count: await Slot.countDocuments({ academy_id: club._id, slot_status: "1" }),
//         };
//       })
//     );

//     return res.status(200).json({ statusCode: 201, message: "Clubs retrieved successfully", data: results });
//   } catch (error) {
//     console.error("Error in getClubsByLocalityAndCategory:", error);
//     return res.status(500).json({ statusCode: 500, message: "Internal server error", error: error.message });
//   }
// };



export const nearby_locality_tiered = async (req, res) => {
  try {
    let { address, category_id, subcategory_id, latitude, longitude } = req.body;

    // ✅ Validate at least address or coordinates
    if ((!address || address.trim() === "") && (!latitude || !longitude)) {
      return res.status(400).json({
        statusCode: 400,
        message: "Either address or coordinates are required",
      });
    }

    // ✅ Step 1: If no coordinates, fetch from Google Maps
    if ((!latitude || !longitude) || (latitude === 0 && longitude === 0)) {
      if (!address) {
        return res.status(400).json({
          statusCode: 400,
          message: "Address is required when coordinates are missing",
        });
      }

      const geoResponse = await axios.get("https://maps.googleapis.com/maps/api/geocode/json", {
        params: {
          address,
          key: process.env.GOOGLE_DISTANCE_API_KEY || "YOUR_API_KEY_HERE",
        },
      });

      if (!geoResponse.data.results.length) {
        return res.status(400).json({
          statusCode: 400,
          message: "Could not find coordinates for the given address",
        });
      }

      const location = geoResponse.data.results[0].geometry.location;
      latitude = location.lat;
      longitude = location.lng;
    }


    // ✅ Step 2: Distance tiers (5, 10, 15, 20 km)
    const distanceTiers = [5000, 10000, 15000, 20000]; // in meters
    let nearbyBranches = [];

    for (const distance of distanceTiers) {
      nearbyBranches = await VendorBranch.find({
        status: 1,
        location: {
          $near: {
            $geometry: { type: "Point", coordinates: [longitude, latitude] },
            $maxDistance: distance,
          },
        },
      });

      if (nearbyBranches.length > 0) {
        break; // Stop when first tier with data found
      }
    }

    if (!nearbyBranches.length) {
      return res.status(200).json({
        statusCode: 200,
        message: "No nearby branches found within 20 km",
        coordinates: { latitude, longitude },
        data: [],
      });
    }

    const branchIds = nearbyBranches.map((b) => b._id);

    // ✅ Step 3: Find clubs for these branches
    const query = { branch_id: { $in: branchIds } };
    if (category_id) query.category_id = category_id;
    if (subcategory_id) query.subcategory_id = subcategory_id;

    const clubs = await Vendorclub.find(query)
      .populate("vendor_id", "vendor_name")
      .populate({
        path: "branch_id",
        select: "branch_name address city state locality",
        populate: {
          path: "locality",
          model: "Locality",
          select: "locality_name pincode status city_id",
        },
      })
      .lean();


    const validClubs = clubs.filter(
      club => club.vendor_id !== null && club.vendor_id !== undefined && club.vendor_id !== ""
    );

    if (!validClubs.length) {
      return res.status(201).json({
        statusCode: 201,
        message: "No clubs found within 20 km",
        coordinates: { latitude, longitude },
        data: [],
      });
    }

    const localities = validClubs
      .map((club) => club.branch_id?.locality) // extract locality object
      .filter((loc) => loc) // remove null/undefined
      .reduce((acc, curr) => {
        if (!acc.some((a) => a._id.toString() === curr._id.toString())) {
          acc.push(curr); // ensure uniqueness
        }
        return acc;
      }, []);

    // ✅ Final Response
    return res.status(201).json({
      statusCode: 201,
      message: "Nearby clubs fetched successfully",
      coordinates: { latitude, longitude },
      nearbyBranchesCount: nearbyBranches.length,
      clubsCount: clubs.length,
      data: localities,
    });


  } catch (error) {
    console.error("Error fetching nearby clubs:", error.message);
    return res.status(500).json({
      statusCode: 500,
      message: "Server error while fetching nearby clubs",
      error: error.message,
    });
  }
};


