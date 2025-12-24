import studentModel from "../../../models/student_models/studentModel.js";



export const get_subscribers = async (req, res) => {
  try {
    const { page = 1, limit = 10, search } = req.body;

    if (!Number.isInteger(Number(page)) || Number(page) < 1) {
      return res.status(400).json({
        status: false,
        statusCode: 401,
        message: "Page must be a positive integer"
      });
    }

    if (!Number.isInteger(Number(limit)) || Number(limit) < 1) {
      return res.status(400).json({
        status: false,
        statusCode: 401,
        message: "Limit must be a positive integer"
      });
    }

    const skip = (Number(page) - 1) * Number(limit);

    let query = {};
    if (search) {
      query = {
        $or: [
          { student_name: { $regex: search, $options: 'i' } },
          { student_last_name: { $regex: search, $options: 'i' } },
          { student_email: { $regex: search, $options: 'i' } },
          { student_mobile_number: { $regex: search, $options: 'i' } },
          { parent_mobile_number: { $regex: search, $options: 'i' } },
          { student_board_name: { $regex: search, $options: 'i' } },
          { school_name: { $regex: search, $options: 'i' } },
        ]
      };
    }

    // Total matching current query (filtered)
    const total = await studentModel.countDocuments(query);

    const subscribers = await studentModel
      .find(query)
      // .select('student_name student_last_name student_email student_mobile_number parent_mobile_number student_profile_img status created_at')
      .select('-password -passcode')
      .skip(skip)
      .limit(Number(limit))
      .sort({ created_at: -1 });

    const totalPages = Math.ceil(total / Number(limit));

    res.status(200).json({
      status: true,
      statusCode: 201,
      message: "Subscribers fetched successfully",
      total,  
      data: subscribers,
      pagination: {
        totalPages,
        currentPage: Number(page),
        limit: Number(limit),
        hasNextPage: Number(page) < totalPages,
        hasPrevPage: Number(page) > 1
      }
    });
  } catch (error) {
    res.status(500).json({
      status: false,
      statusCode: 500,
      message: "Error fetching subscribers",
      error: error.message
    });
  }
};



