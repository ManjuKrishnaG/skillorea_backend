import Student from "../../../models/student_models/studentModel.js";


export const requestStudentDelete = async (req, res) => {
 
  try {
   const {student_id} = req.body

    const student = await Student.findOne({ _id: student_id });

    if (!student) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Student not found.",
      });
    }

    // Update the student with delete request and status 4
    const updatedStudent = await Student.findOneAndUpdate(
      { _id: student_id },
      {
        delete_requested: true,
        status: 4, // Set to waiting for delete requested
        updated_at: new Date(),
        last_active: student.last_active, // Preserve last_active unless updated elsewhere
      },
      { new: true }
    );

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Delete request submitted. Awaiting admin approval.",
      data: updatedStudent,
    });
  } catch (error) {
    console.error("Error requesting delete:", error);
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error.",
      error: error.message,
    });
  }
};