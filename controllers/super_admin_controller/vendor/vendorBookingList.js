import Booking from '../../../models/super_admin_models/vendor/club/bookingclub.model.js';
import Vendor from "../../../models/super_admin_models/vendor/vendorRegistration/vendor.model.js";
import mainCategory from "../../../models/super_admin_models/vendor/vendorcategory.model.js"; 
import subCategory from "../../../models/super_admin_models/vendor/category.model.js";
import vendorclubSchema from "../../../models/super_admin_models/vendor/club/club.model.js";
import localityModel from '../../../models/super_admin_models/vendor/vendorRegistration/locality.model.js';

export const getBookingStatusCounts = async (req, res) => {
  try {
    const counts = await VendorMou.aggregate([
      {
        $group: {
          _id: '$approved_status',
          count: { $sum: 1 }
        }
      }
    ]);
 
    const statusCounts = {
      total_vendorcount: 0,
       verified: 0,
       declined: 0,
       pending: 0,
     
     
    };
 
    counts.forEach(item => {
      switch (item._id) {
        case 1: statusCounts.pending = item.count; break;
        case 2: statusCounts.verified = item.count; break;
        case 3: statusCounts.declined = item.count; break;
      }
      statusCounts.total_vendorcount += item.count;
    });
 
    res.status(201).json({
      statusCode: 201,
      success: true,
      message: 'Booking status counts retrieved successfully',
      data: statusCounts
    });
 
  } catch (error) {
 
    res.status(500).json({
      status: 500,
      success: false,
      message: 'Internal server error while fetching booking counts',
      error: error.message
    });
  }
};

export const getVendorsWithDetails = async (req, res) => {
  try {
    let { page, limit, search = "", approved_status, locality } = req.body;

    // Convert and validate page & limit
    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 10;

    if (pageNum < 1 || limitNum < 1) {
      return res.status(400).json({
        statusCode: 400,
        message: "Invalid page or limit value"
      });
    }

    const skip = (pageNum - 1) * limitNum;

    // Build dynamic match stage
    const matchStage = {};

    if (approved_status) {
      matchStage.approved_status = approved_status;
    }

    if (locality) {
      matchStage.locality = locality;
    }

    if (search) {
      matchStage.academic_name = { $regex: search, $options: "i" };
    }

    const pipeline = [
      { $match: matchStage },
      {
        $lookup: {
          from: "localities",
          localField: "locality",
          foreignField: "_id",
          as: "localityData"
        }
      },
      {
        $unwind: {
          path: "$localityData",
          preserveNullAndEmptyArrays: true
        }
      },
      {
        $project: {
          _id: 0,
          academic_name: 1,
          approved_status: 1,
          address: 1,
          locality: "$localityData.locality_name"
        }
      },
      { $skip: skip },
      { $limit: limitNum }
    ];

    const countPipeline = [{ $match: matchStage }];

    const [data, totalCount] = await Promise.all([
      Vendor.aggregate(pipeline),
      Vendor.aggregate(countPipeline).then((result) => result.length)
    ]);

    return res.status(200).json({
      statusCode: 201,
      message: "Vendor details fetched successfully",
      currentPage: pageNum,
      totalPages: Math.ceil(totalCount / limitNum),
      totalVendors: totalCount,
      data
    });

  } catch (error) {
    console.error("Error fetching vendor details:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error",
      error: error.message
    });
  }
};





// export const getVendorsWithDetails = async (req, res) => {
//   try {
//     const page = parseInt(req.query.page) || 1;
//     const limit = parseInt(req.query.limit) || 10;
//     const skip = (page - 1) * limit;

//     // Fetch vendor clubs with populated fields
//     const vendorClubs = await vendorclubSchema
//       .find()
//       .populate({
//         path: 'vendor_id',
//         select: 'academic_name approved_status address',
//         populate: {
//           path: 'locality',
//           select: 'locality_name',
//           model: 'Locality'
//         }
//       })
//       .populate({
//         path: 'subcategory_id',
//         select: 'subcategory_name',
//         populate: {
//           path: 'category_id',
//           select: 'category_name'
//         }
//       })
//       .populate({
//         path: 'locality',
//         select: 'locality_name',
//         model: 'Locality'
//       })
//       .select('address locality')
//       .skip(skip)
//       .limit(limit);

//     const total = await vendorclubSchema.countDocuments();

//     // Format the response data
//     const formattedVendorClubs = vendorClubs.map(club => ({
//       academic_name: club.vendor_id?.academic_name || null,
//       category_name: club.subcategory_id?.category_id?.category_name || null,
//       subcategory_name: club.subcategory_id?.subcategory_name || null,
//       locality: club.locality?.locality_name || club.vendor_id?.locality?.locality_name || null,
//       address: club.address || club.vendor_id?.address || null,
//       approved_status: club.vendor_id?.approved_status || null
//     }));

//     res.status(201).json({
//       statusCode: 201,
//       statusMessage: "OK",
//       success: true,
//       message: "Vendor clubs fetched successfully",
//       data: formattedVendorClubs,
//       pagination: {
//         total,
//         page,
//         limit,
//         totalPages: Math.ceil(total / limit),
//         hasNextPage: page * limit < total,
//         hasPreviousPage: page > 1
//       }
//     });
//   } catch (error) {
//     res.status(500).json({
//       statusCode: 500,
//       statusMessage: "Internal Server Error",
//       success: false,
//       message: "Error fetching vendor clubs",
//       error: error.message
//     });
//   }
// };