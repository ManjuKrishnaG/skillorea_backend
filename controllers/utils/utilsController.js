// Import Model
import Roles from "../../models/roles_models/rolesModel.js";
import Grade from "../../models/student_models/student_Grade_Model.js";
import StudentBoard from "../../models/student_models/StudentBoard.js";
import Country from "../../models/CountryModel.js";
import State from "../../models/StateModel.js";
import City from "../../models/CityModel.js";
import mongoose from "mongoose";
import Locality from "../../models/super_admin_models/vendor/vendorRegistration/locality.model.js";
import District from "../../models/DistrictModel.js";
import VendorBranch from "../../models/super_admin_models/vendor/vendorRegistration/branch.model.js"
import VendorClubs from "../../models/super_admin_models/vendor/club/club.model.js"
import VendorMou from "../../models/super_admin_models/vendor/mou/mou.model.js"
// Crete Roles
export const create_roles = async (req, res) => {
  const { role_name } = req.body;
  if (!role_name) {
    return res.status(400).json({
      status: "error",
      statusCode: 400,
      message: "Role Name is required",
    });
  }
  try {
    // Check for duplicate role_name and role_id
    const existingRole = await Roles.findOne({
      $or: [{ role_name }],
    });

    if (existingRole) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Role Name or Role ID already exists",
      });
    }

    // If no duplicates, create the new role
    const newRole = new Roles({ role_name });
    await newRole.save();

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Role created successfully",
      // data: newRole
    });
  } catch (error) {
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: error.message,
    });
  }
};

// Grades
export const create_grades = async (req, res) => {
  const { grade_name, description } = req.body;

  // Check if all required fields are provided
  if (!grade_name) {
    return res.status(400).json({
      status: "error",
      statusCode: 400,
      message: "Grade Name required",
    });
  }

  try {
    // Check if the grade already exists
    const existingGrade = await Grade.findOne({ grade_name });
    if (existingGrade) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Grade Name already exists",
      });
    }

    // If no duplicates, create the new grade
    const newGrade = new Grade({
      grade_name,
      description: description || "", // Optional field for description
    });

    // Save the grade to the database
    await newGrade.save();

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Grade created successfully",
      data: newGrade,
    });
  } catch (error) {
    console.error("Error creating grade:", error);
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Server error",
      error,
    });
  }
};

export const list_grades = async (req, res) => {
  try {
    // Extract query parameters
    const { grade_name, status } = req.query;

    // Create query filter
    const query = {};
    if (grade_name) query.grade_name = grade_name;
    if (status) query.status = status;

    // Retrieve grades from the database with optional filters
    const grades = await Grade.find({ ...query, status: 1 });

    // Custom sorting based on the numeric value in grade_name
    grades.sort((a, b) => {
      const numA = parseInt(a.grade_name.match(/\d+/) || 0, 10);
      const numB = parseInt(b.grade_name.match(/\d+/) || 0, 10);
      return numA - numB;
    });

    if (!grades.length) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "No grades found",
      });
    }

    return res.status(200).json({
      status: "success",
      statusCode: 201,
      message: "Grades fetched successfully",
      data: grades,
    });
  } catch (error) {
    console.error("Error fetching grades:", error);
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Server error",
      error,
    });
  }
};

export const update_grade = async (req, res) => {
  try {
    const { id } = req.params; // Get the grade ID from request parameters
    const { grade_name, description } = req.body; // Get new values from request body

    // Log the received grade_name
    // console.log("Received Grade Name:", grade_name);

    // Check if the grade exists
    const grade = await Grade.findById(id);
    if (!grade) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Grade not found",
      });
    }

    // Check if grade_name is being updated and if it already exists
    if (grade_name && grade_name !== grade.grade_name) {
      const existingGrade = await Grade.findOne({ grade_name });
      if (existingGrade) {
        return res.status(400).json({
          status: "error",
          statusCode: 400,
          message: "Grade Name already exists",
        });
      }
    }

    // Update fields if provided
    if (grade_name) grade.grade_name = grade_name;
    if (description !== undefined && description !== "") {
      grade.description = description;
    }

    // Save the updated grade
    await grade.save();

    return res.status(200).json({
      status: "success",
      statusCode: 201,
      message: "Grade updated successfully",
      data: grade,
    });
  } catch (error) {
    console.error("Error updating grade:", error);
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Server error",
      error,
    });
  }
};


export const delete_grade = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate ObjectId
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Invalid grade ID",
      });
    }

    // Find and update the status to 3 instead of deleting
    const grade = await Grade.findByIdAndDelete(id);

    if (!grade) {
      return res.status(404).json({
        status: "error",
        statusCode: 400,
        message: "Grade not found",
      });
    }

    return res.status(200).json({
      status: "success",
      statusCode: 201,
      message: "Grade marked as deleted successfully",
      data: grade,
    });
  } catch (error) {
    console.error("Error deleting grade:", error);
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Server error",
      error,
    });
  }
};




// student board
// Create Student Board
export const create_student_board = async (req, res) => {
  const { board_name, description } = req.body;

  // Check if all required fields are provided
  if (!board_name) {
    return res.status(400).json({
      status: "error",
      statusCode: 400,
      message: "Board Name required",
    });
  }

  try {
    // Check if the board already exists
    const existingBoard = await StudentBoard.findOne({ board_name });
    if (existingBoard) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Board Name already exists",
      });
    }

    // If no duplicates, create the new student board
    const newBoard = new StudentBoard({
      board_name,
      description: description || "", // Optional field for description
    });

    // Save the board to the database
    await newBoard.save();

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Student Board created successfully",
      data: newBoard,
    });
  } catch (error) {
    console.error("Error creating student board:", error);
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Server error",
      error,
    });
  }
};

// List Student Boards
export const list_student_boards = async (req, res) => {
  try {
    // Optional filters for board name and status
    const { board_name, status } = req.query;

    const query = {};
    if (board_name) query.board_name = board_name;
    if (status) query.status = status;

    // Retrieve all student boards with optional filters
    const boards = await StudentBoard.find(query).sort({ board_name: 1 }); // Sorting boards by name alphabetically

    if (!boards.length) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "No student boards found",
      });
    }

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Student Boards fetched successfully",
      data: boards,
    });
  } catch (error) {
    console.error("Error fetching student boards:", error);
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Server error",
      error,
    });
  }
};


// Country list
export const country_list = async (req, res) => {
  try {
    const country_list = await Country.find();

    if (country_list.length > 0) {
      return res.status(200).json({
        status: "success",
        statusCode: 201,
        message: "Country list retrieved successfully",
        data: country_list,
      });
    } else {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "No country list found",
      });
    }
  } catch (error) {
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error",
      error: error.message || error,
    });
  }
};

// State list
export const state_list = async (req, res) => {
  try {
    const { country_id } = req.body; // Get country_id from request body

    if (!country_id) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Country Id is required",
      });
    }

    // Find the country by its 'id' field instead of '_id'
    const country = await Country.findOne({ id: country_id });
   
    if(!country) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Country not found",
      });
    }

    // Find states based on country_id and sort alphabetically by name
    const states = await State.find({ country_id: country_id })
      .sort({ name: 1 }); // 1 for ascending order, -1 for descending

    if (states.length > 0) {
      return res.status(201).json({
        status: "success",
        statusCode: 201,
        message: `State list for country ID ${country_id} retrieved successfully`,
        data: states,
      });
    } else {
      return res.status(404).json({ // Changed from 400 to 404 for "not found"
        status: "error",
        statusCode: 404,
        message: "No states found for the given country ID",
      });
    }
  } catch (error) {
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error",
      error: error.message || error,
    });
  }
};

// City list
export const city_list = async (req, res) => {
  try {
    const { state_id } = req.body; // Get country_id from request body

    if (!state_id) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "State Id is required",
      });
    }

    // Find the country by its 'id' field instead of '_id'
    const state = await State.findOne({ id: state_id });
    if(!state) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "State not found",
      });
    }
  

    const cities = await District.find({ state_id: state_id }).sort({ name: 1 });

    if (cities.length > 0) {
      return res.status(200).json({
        status: "success",
        statusCode: 201,
        message: `City list for state ID ${state_id} retrieved successfully`,
        data: cities,
      });
    } else {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "No Cities found for the given state ID",
      });
    }
  } catch (error) {
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error",
      error: error.message || error,
    });
  }
};




export const area_list = async (req, res) => {
  try {
    const { locality_id } = req.body;

    if (!locality_id) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Locality Id is required",
      });
    }

    // ✅ Find locality and populate city details
    const locality = await Locality.findById(locality_id)
      .populate({
        path: "city_id",
        model: District,
        select: "name", // Only fetch 'name' field from District
      });

    if (!locality) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Locality not found",
      });
    }

    // ✅ Build response
    return res.status(200).json({
      statusCode: 200,
      message: "Locality found successfully",
      data: {
        _id: locality._id,
        locality_name: locality.locality_name,
        city_id: locality.city_id?._id || null,
        city_name: locality.city_id?.name || null,
        pincode: locality.pincode,
        status: locality.status,
      },
    });
  } catch (error) {
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error",
      error: error.message || error,
    });
  }
};





// export const locality_list = async ( req, res) => {
//   try {
//     const { city_id } = req.body;

//     if(!city_id) {
//       return res.status(400).json({
//         status: "error",
//         statusCode: 400,
//         message: "City Id is required",
//       });

//     }

//     const city = await District.findOne({ _id: city_id });

//     if(!city) {
//       return res.status(400).json({
//         status: "error",
//         statusCode: 400,
//         message: "City not found",
//       });
//     }

//     const localities = await Locality.find({ city_id: city_id }).sort({ locality_name: 1 });

//     if(localities.length > 0) {
//       return res.status(200).json({
//         status: "success",
//         statusCode: 201,
//         message: "Locality list retrived successfully",
//         data: localities,
//       });
//     } else {
//       return res.status(400).json({
//         status: "error",
//         statusCode: 400,        
//         message: "No localities found for the given city ID",
//       });
//     }
//   } catch (error) {
//     return res.status(500).json({
//       status: "error",
//       statusCode: 500,
//       message: "Internal server error",
//       error: error.message || error,
//     });
//   }
// }


export const locality_list = async (req, res) => {
  try {
    const { city_id, locality_id } = req.body;

    if (!city_id) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "City Id is required",
      });
    }

    const city = await District.findById(city_id);
    if (!city) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "City not found",
      });
    }

    // ✅ If locality_id is given → check for branches/clubs
    if (locality_id) {
      const branches = await VendorBranch.find({ locality: locality_id, status: 1 });

      if (branches.length > 0) {
        // Check if any club exists for these branches
        const branchIds = branches.map((b) => b._id);
        const vendorClub = await VendorClubs.findOne({ branch_id: { $in: branchIds } });

        if (vendorClub) {
          // Club exists → return this locality
          const locality = await Locality.findById(locality_id);
          return res.status(200).json({
            status: "success",
            statusCode: 200,
            message: "Locality has clubs",
            data: [locality],
          });
        } 
      }

      // Branch not found or no clubs → return nearest branch's locality
      // Get nearest branch in city
      const allBranches = await VendorBranch.find({ status: 1, city: city_id, "location.coordinates": { $exists: true } });

      if (!allBranches.length) {
        return res.status(404).json({
          status: "error",
          statusCode: 404,
          message: "No branches available in this city",
        });
      }

      // Find nearest branch manually using distance formula
      let nearestBranch = null;
      let minDistance = Infinity;
      let targetLocalityCoords = null;

      if (branches.length > 0) {
        targetLocalityCoords = [branches[0].longitude, branches[0].latitude];
      } else {
        // fallback: use city center if branch not in requested locality
        targetLocalityCoords = [allBranches[0].longitude, allBranches[0].latitude];
      }

      allBranches.forEach((b) => {
        const [lng1, lat1] = targetLocalityCoords;
        const [lng2, lat2] = [b.longitude, b.latitude];
        // simple Euclidean distance (approx)
        const dist = Math.sqrt((lng1 - lng2) ** 2 + (lat1 - lat2) ** 2);
        if (dist < minDistance) {
          minDistance = dist;
          nearestBranch = b;
        }
      });

      const nearestLocality = await Locality.findById(nearestBranch.locality);
      return res.status(200).json({
        status: "success",
        statusCode: 200,
        message: "Nearest locality retrieved",
        data: [nearestLocality],
      });
    }

    // ✅ Default: if only city_id is given → return all localities
    const localities = await Locality.find({ city_id }).sort({ locality_name: 1 });
    if (!localities.length) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "No localities found for the given city ID",
      });
    }

    return res.status(200).json({
      status: "success",
      statusCode: 201,
      message: "Locality list retrieved successfully",
      data: localities,
    });
  } catch (error) {
    console.error("Error in locality_list:", error);
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error",
      error: error.message || error,
    });
  }
};



export const locality_list_new = async (req, res) => {
  try {
    const { city_id, category_id } = req.body;

    if (!city_id) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "City Id is required",
      });
    }

    if (!category_id) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Category Id is required",
      });
    }

    // 1️⃣ check if city exists
    const city = await District.findById(city_id);
    if (!city) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "City not found",
      });
    }

    // 2️⃣ find all localities in that city
    const localities = await Locality.find({ city_id }).sort({ locality_name: 1 });
    if (!localities.length) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "No localities found for the given city ID",
      });
    }

    const localityIds = localities.map((loc) => loc._id);

    // 3️⃣ find all branches inside these localities
    const branches = await VendorBranch.find({
      locality: { $in: localityIds },
      status: 1,
    });

    if (!branches.length) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "No branches found in the given city ID",
      });
    }

    // 4️⃣ find all vendor clubs for the category
    const vendorClubs = await VendorClubs.find({
      category_id: category_id,
    }).select("branch_id vendor_id category_id");

    if (!vendorClubs.length) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "No vendors found for the given category ID",
      });
    }

    // 5️⃣ get all vendor_ids from vendorClubs
    const vendorIds = vendorClubs.map((vc) => vc.vendor_id?.toString());

    // 6️⃣ check VendorMou collection for these vendor_ids
    const vendorsWithMou = await VendorMou.find({
      _id: { $in: vendorIds },
      pdf_link: { $exists: true, $ne: "" },
    }).select("_id");

    if (!vendorsWithMou.length) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "No vendors have a valid MOU",
      });
    }


    const validVendorIds = vendorsWithMou.map((v) => v._id.toString());

    // 7️⃣ Filter vendor clubs that have valid MOUs
    const validVendorClubs = vendorClubs.filter((vc) => 
      validVendorIds.includes(vc.vendor_id?.toString())
    );

    if (!validVendorClubs.length) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "No vendor clubs found with valid MOUs",
      });
    }


    // 8️⃣ Get branch_ids from valid vendor clubs
    const validBranchIds = validVendorClubs.map((vc) => vc.branch_id?.toString());
   

    // 9️⃣ Filter branches that are both in our localities AND in valid vendor clubs
    const validBranches = branches.filter((branch) => 
      validBranchIds.includes(branch._id?.toString())
    );

    if (!validBranches.length) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "No branches found that match valid vendor clubs with MOUs",
      });
    }


    // 🔟 Get locality IDs from valid branches
    const validBranchLocalityIds = [
      ...new Set(validBranches.map((b) => b.locality.toString()))
    ];
    

    // 1️⃣1️⃣ Filter localities that have valid branches
    const localitiesWithBranches = localities.filter((loc) =>
      validBranchLocalityIds.includes(loc._id.toString())
    );

    if (!localitiesWithBranches.length) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "No localities found for vendors with a valid MOU",
      });
    }

    // 1️⃣2️⃣ return localities
    return res.status(200).json({
      status: "success",
      statusCode: 200,
      message: "Locality list retrieved successfully",
      data: localitiesWithBranches,
    });
  } catch (error) {
    console.error("Error in locality_list_new:", error);
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error",
      error: error.message || error,
    });
  }
};






export const insert_locality = async (req, res) => {
  try {
    const localities = req.body;

    if (!Array.isArray(localities) || localities.length === 0) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Request body should be a non-empty array of localities",
      });
    }

    const missingFields = localities.some(
      ({ city_id, locality_name, pincode }) => !city_id || !locality_name || !pincode
    );

    if (missingFields) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Each locality must have city_id, locality_name, and pincode",
      });
    }

    // Find existing localities
    const localityNames = localities.map(({ locality_name }) => locality_name);
    const cityIds = [...new Set(localities.map(({ city_id }) => city_id))];
    
    const existingLocalities = await Locality.find({
      city_id: { $in: cityIds },
      locality_name: { $in: localityNames },
    });

    const existingSet = new Set(existingLocalities.map(l => `${l.city_id}-${l.locality_name}`));

    const newLocalities = localities.filter(
      ({ city_id, locality_name }) => !existingSet.has(`${city_id}-${locality_name}`)
    );

    if (newLocalities.length === 0) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "All localities already exist in their respective cities",
      });
    }

    const insertedLocalities = await Locality.insertMany(newLocalities);

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Localities added successfully",
      data: insertedLocalities,
    });
  } catch (error) {
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error",
      error: error.message || error,
    });
  }
};