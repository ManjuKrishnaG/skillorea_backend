import School from "../../models/school/schoolModel.js";



// Create a new school
export const create_School = async (req, res) => {
    try {
        const { 
            school_name, 
            country_id, 
            country_name, 
            state_id, 
            state_name, 
            city_id, 
            city_name, 
            school_address, 
            board_name, 
            school_type,
            status 
        } = req.body;

        // Required fields validation
        const requiredFields = { school_name, country_id, country_name, state_id, state_name, city_id, city_name, school_type};
        for (const [key, value] of Object.entries(requiredFields)) {
            if (!value) {
                return res.status(400).json({
                    status: "error",
                    statusCode: 400,
                    message: `${key.replace('_', ' ')} is required`,
                });
            }
        }

        // Validate board_name against enum
        const allowedBoards = ["CBSE", "NIOS", "MATRICULATION", "IGCSE", "IB", "STATE BOARD", "ICSE"];
        if (!allowedBoards.includes(board_name)) {
            return res.status(400).json({
                status: "error",
                statusCode: 400,
                message: "Invalid board name. Allowed values: " + allowedBoards.join(", "),
            });
        }

        // Check if the school name already exists
        const existingSchool = await School.findOne({ school_name });
        if (existingSchool) {
            return res.status(400).json({
                status: "error",
                statusCode: 400,
                message: "School name already exists",
            });
        }

        // Create and save new school record
        const newSchool = new School({
            school_name,
            country_id,
            country_name,
            state_id,
            state_name,
            city_id,
            city_name,
            school_address,
            board_name,
            school_type,
            status: status || 1, // Default to 1 if status is not provided
        });

        await newSchool.save();

        return res.status(201).json({
            status: "success",
            statusCode: 201,
            message: "School created successfully",
            school: newSchool,
        });

    } catch (error) {
        console.error("Error creating school:", error);
        return res.status(500).json({
            status: "error",
            statusCode: 500,
            message: "Server error",
            error: error.message,
        });
    }
};


// Get all schools
export const get_Schools = async (req, res) => {
    try {
        let { page, limit, search, schoolName, boardName, country, state, city } = req.query;

        page = parseInt(page) || 1;
        limit = parseInt(limit) || 10;
        const skip = (page - 1) * limit;

        let filter = {};

        // Search functionality (unchanged)
        if (search) {
            filter.$or = [
                { school_name: { $regex: search, $options: "i" } },
                { state_name: { $regex: search, $options: "i" } },
                { city_name: { $regex: search, $options: "i" } },
            ];
            if (!isNaN(search)) {
                filter.$or.push({ status: Number(search) });
            } else if (/^act/i.test(search)) {
                filter.$or.push({ status: 1 });
            } else if (/^inact/i.test(search)) {
                filter.$or.push({ status: 2 });
            }
        }

        // Additional filters
        if (schoolName) {
            filter.school_name = { $regex: schoolName, $options: "i" };
        }
        if (boardName) {
            filter.board_name = { $regex: boardName, $options: "i" };
        }
        if (country) {
            filter.$or = filter.$or || [];
            filter.$or.push(
                { country_name: { $regex: country, $options: "i" } },
                { country_id: country } // Also allow searching by country ID
            );
        }
        if (state) {
            filter.$or = filter.$or || [];
            filter.$or.push(
                { state_name: { $regex: state, $options: "i" } },
                { state_id: state } // Also allow searching by state ID
            );
        }
        if (city) {
            filter.$or = filter.$or || [];
            filter.$or.push(
                { city_name: { $regex: city, $options: "i" } },
                { city_id: city } // Also allow searching by city ID
            );
        }

        const schools = await School.find(filter)
            .skip(skip)
            .limit(limit)
            .sort({ school_name: 1 })
            .collation({ locale: "en", strength: 2 });

        const totalSchools = await School.countDocuments(filter);
        
        res.status(201).json({
            status: "success",
            statusCode: 201,
            totalSchools,
            totalPages: Math.ceil(totalSchools / limit),
            message: "Schools retrieved successfully",
            data: schools,
        });
    } catch (error) {
        console.error("Error fetching schools:", error);
        res.status(500).json({
            status: "error",
            statusCode: 500,
            message: "Server error",
        });
    }
};

export const getAllSchools = async (req, res) => {
    try {
        let { page, limit, search, schoolName, boardName, country, state, city } = req.body;
        page = parseInt(page);
        limit = parseInt(limit);
        const skip = (page - 1) * limit;

        let filter = {};

        // Search filter
        if (search) {
            const searchFilter = [
                { school_name: { $regex: search, $options: "i" } },
                { state_name: { $regex: search, $options: "i" } },
                { city_name: { $regex: search, $options: "i" } },
            ];
            if (!isNaN(search)) {
                searchFilter.push({ status: Number(search) });
            } else if (/^act/i.test(search)) {
                searchFilter.push({ status: 1 });
            } else if (/^inact/i.test(search)) {
                searchFilter.push({ status: 2 });
            }
            filter.$or = searchFilter;
        }

        // Filters by field
        if (schoolName) filter.school_name = { $regex: schoolName, $options: "i" };
        if (boardName) filter.board_name = { $regex: boardName, $options: "i" };

        if (country) {
            filter.$or = filter.$or || [];
            filter.$or.push(
                { country_name: { $regex: country, $options: "i" } },
                { country_id: country }
            );
        }

        if (state) {
            filter.$or = filter.$or || [];
            filter.$or.push(
                { state_name: { $regex: state, $options: "i" } },
                { state_id: state }
            );
        }

        if (city) {
            filter.$or = filter.$or || [];
            filter.$or.push(
                { city_name: { $regex: city, $options: "i" } },
                { city_id: city }
            );
        }

        const schools = await School.find(filter)
            .skip(skip)
            .limit(limit)
            .sort({ school_name: 1 })
            .collation({ locale: "en", strength: 2 });

        const totalSchools = await School.countDocuments(filter);

        res.status(200).json({
            status: "success",
            statusCode: 200,
            totalSchools,
            totalPages: Math.ceil(totalSchools / limit),
            currentPage: page,
            pageSize: schools.length,
            message: "Schools retrieved successfully",
            data: schools,
        });
    } catch (error) {
        console.error("Error fetching schools:", error);
        res.status(500).json({
            status: "error",
            statusCode: 500,
            message: "Server error",
        });
    }
};


// Get a single school by ID
export const get_SchoolById = async (req, res) => {
    try {
        const school = await School.findById(req.params.id);
        if (!school) {
            return res.status(404).json({
                status: "error",
                statusCode: 400,
                message: "School not found",
            });
        }
        res.status(201).json({
            status: "success",
            statusCode: 201,
            message: "School retrieved successfully",
            school,
        });
    } catch (error) {
        //console.error("Error fetching school:", error);
        res.status(500).json({
            status: "error",
            statusCode: 500,
            message: "Server error",
        });
    }
};


// Get schools by country, state, and city
export const get_SchoolsByLocation = async (req, res) => {
    const { country_id, state_id, city_id, board } = req.query;

    try {
        // Check for required fields
        const requiredFields = { country_id, state_id, city_id, board };
        for (const [key, value] of Object.entries(requiredFields)) {
            if (!value) {
                return res.status(400).json({
                    status: "error",
                    statusCode: 400,
                    message: `${key.replace('_', ' ')} is required`,
                });
            }
        }

        // Convert board to uppercase to match enum values
        let formattedBoard = board.toUpperCase();

        // Build the query dynamically
        let query = { country_id, state_id, city_id, board_name: formattedBoard };

        // Fetch and sort schools alphabetically by name
        const schools = await School.find(query).sort({ school_name: 1 });

        if (schools.length === 0) {
            return res.status(404).json({ // 404 (Not Found) is more appropriate
                status: "error",
                statusCode: 404,
                message: "No schools found for the given filters",
            });
        }

        res.status(201).json({
            status: "success",
            statusCode: 201,
            message: "Schools retrieved successfully",
            count: schools.length,
            schools,
        });

    } catch (error) {
        res.status(500).json({
            status: "error",
            statusCode: 500,
            message: error.message,
        });
    }
};








// Update school by ID
// export const update_School = async (req, res) => {
//     try {
//        const school = await School.findByIdAndUpdate(req.params.id, req.body, { new: true });
//         if (!school) {
//             return res.status(404).json({
//                 status: "error",
//                 statusCode: 400,
//                 message: "School not found",
//             });
//         }
//         res.status(200).json({
//             status: "success",
//             statusCode: 201,
//             message: "School updated successfully",
//             school,
//         });
//     } catch (error) {
//         console.error("Error updating school:", error);
//         res.status(500).json({
//             status: "error",
//             statusCode: 500,
//             message: "Server error",
//         });
//     }
// };

// Update an existing school
export const update_School = async (req, res) => {
    try {
        const { id } = req.params; // Get the school ID from request parameters
        const { school_name, country_id, country_name, state_id, state_name, city_id, city_name,board_name,status,school_address } = req.body;
        // console.log(req.body);
        // Check if the school exists
        const school = await School.findById(id);
        if (!school) {
            return res.status(401).json({
                status: "error",
                statusCode: 401,
                message: "School not found",
            });
        }

        // Check if school_name is being updated and if it already exists
        if (school_name && school_name !== school.school_name) {
            const existingSchool = await School.findOne({ school_name });
            if (existingSchool) {
                return res.status(401).json({
                    status: "error",
                    statusCode: 401,
                    message: "School name already exists",
                });
            }
        }

        // Update fields only if provided in the request body
        if (school_name) school.school_name = school_name;
        if (school_address) school.school_address = school_address;
        if (country_id) school.country_id = country_id;
        if (country_name) school.country_name = country_name;
        if (state_id) school.state_id = state_id;
        if (state_name) school.state_name = state_name;
        if (city_id) school.city_id = city_id;
        if (city_name) school.city_name = city_name;
        if(status) school.status=status;
        if(board_name) school.board_name=board_name;

        // Save the updated school details
        await school.save();

        return res.status(201).json({
            status: "success",
            statusCode: 201,
            message: "School updated successfully",
            data: school,
        });

    } catch (error) {
        // console.error("Error updating school:", error);
        return res.status(501).json({
            status: "error",
            statusCode: 501,
            message: "Server error",
            error,
        });
    }
};


// Delete school by ID
export const delete_School = async (req, res) => {
    try {
        
        const school = await School.findByIdAndDelete(req.params.id);
        // console.log("ss",school)
    
        if (!school) {
            return res.status(404).json({
                status: "error",
                statusCode: 400,
                message: "School not found",
            });
        }
        res.status(200).json({
            status: "success",
            statusCode: 201,
            message: "School deleted successfully",
        });
    } catch (error) {
        // console.error("Error deleting school:", error);
        res.status(500).json({
            status: "error",
            statusCode: 500,
            message: "Server error",
        });
    }
};


export const editSchoolStatus = async (req, res) => {
    try {
      const { _id, status } = req.body;  // Only expecting _id and status
  
      if (!_id) {
        return res.status(401).json({
          success: false,
          statusCode: 401,
          message: "School ID is required",
        });
      }
  
      
      const school = await School.findById(_id);
      if (!school) {
        return res.status(404).json({
          success: false,
          statusCode: 404,
          message: "School not found",
        });
      }
  
      // 🔹 Toggle status between "1" and "2"
      const newStatus = school.status === 1 ? 2 : 1;
  
      // Update only the status field
      const updatedSchool = await School.findByIdAndUpdate(
        _id,
        { $set: { status: newStatus } },
        { new: true }
      );
  
      res.status(201).json({
        success: true,
        statusCode: 201,
        message: "School status updated",
        data: updatedSchool,
      });
  
    } catch (error) {
    //   console.error("Error updating School status:", error);
      res.status(500).json({
        success: false,
        statusCode: 500,
        message: "Internal Server Error",
        error: error.message,
      });
    }
  };