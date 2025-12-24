import TeacherRegister from "../../models/TeacherModel/teacherRegisterModel.js";
import mongoose from "mongoose";


export const getTeachers = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10; 
    const skip = (page - 1) * limit;

    const teachers = await TeacherRegister.find({ status: { $ne: 3 } })
      .populate({
        path: 'role',
        select: 'name', 
        model: 'Roles'
      })
      .select('teacher_name gender dateOfBirth dateOfJoining department designation address teacher_mobile teacher_email status profileImage')
      .skip(skip)
      .limit(limit);

    const total = await TeacherRegister.countDocuments({ status: { $ne: 3 } });

    // Format the response data
    const formattedTeachers = teachers.map(teacher => ({
      _id: teacher._id,
      teacher_name: teacher.teacher_name,
      gender: teacher.gender || null,
      dateOfBirth: teacher.dateOfBirth ? teacher.dateOfBirth.toISOString().split('T')[0] : null,
      dateOfJoining: teacher.dateOfJoining ? teacher.dateOfJoining.toISOString().split('T')[0] : null,
      department: teacher.department,
      designation: teacher.designation,
      address: teacher.address,
      teacher_mobile: teacher.teacher_mobile,
      teacher_email: teacher.teacher_email,
      status: teacher.status,
    }));

    res.status(201).json({
      success: true,
      msg: "Teachers fetched successfully",
      status: 201,
      data: formattedTeachers,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1
      }
    });
  } catch (error) {
    console.error("Error in getTeachers:", error.message);
    res.status(500).json({
      success: false,
      msg: "Error fetching teachers",
      status: 500,
      error: error.message
    });
  }
};

export const editTeacher = async (req, res) => {
  try {
    const { teacherId, teacher_name, gender, dateOfBirth, dateOfJoining, department, designation, address, teacher_mobile, status } = req.body;

  

    // Validate teacherId
    if (!teacherId || typeof teacherId !== "string" || !mongoose.Types.ObjectId.isValid(teacherId)) {
      console.log("Invalid teacherId detected:", teacherId);
      return res.status(400).json({
        success: false,
        msg: "Invalid teacher ID",
        status: 400,
        debug: { teacherId, isValidObjectId: mongoose.Types.ObjectId.isValid(teacherId) }
      });
    }

    // Validate required fields (only if provided)
    const updateData = {};
    if (teacher_name !== undefined) {
      if (typeof teacher_name !== "string" || teacher_name.trim() === "") {
        return res.status(400).json({
          success: false,
          msg: "Teacher name must be a non-empty string",
          status: 400
        });
      }
      updateData.teacher_name = teacher_name.trim();
    }
    if (gender !== undefined) {
      if (gender && !["Male", "Female", "Other"].includes(gender)) {
        return res.status(400).json({
          success: false,
          msg: "Gender must be 'Male', 'Female', or 'Other'",
          status: 400
        });
      }
      updateData.gender = gender || null;
    }
    if (dateOfBirth !== undefined) {
      if (dateOfBirth && isNaN(Date.parse(dateOfBirth))) {
        return res.status(400).json({
          success: false,
          msg: "Invalid date of birth",
          status: 400
        });
      }
      updateData.dateOfBirth = dateOfBirth ? new Date(dateOfBirth) : null;
    }
    if (dateOfJoining !== undefined) {
      if (dateOfJoining && isNaN(Date.parse(dateOfJoining))) {
        return res.status(400).json({
          success: false,
          msg: "Invalid date of joining",
          status: 400
        });
      }
      updateData.dateOfJoining = dateOfJoining ? new Date(dateOfJoining) : null;
    }
    if (department !== undefined) {
      if (typeof department !== "string" || department.trim() === "") {
        return res.status(400).json({
          success: false,
          msg: "Department must be a non-empty string",
          status: 400
        });
      }
      updateData.department = department.trim();
    }
    if (designation !== undefined) {
      if (typeof designation !== "string" || designation.trim() === "") {
        return res.status(400).json({
          success: false,
          msg: "Designation must be a non-empty string",
          status: 400
        });
      }
      updateData.designation = designation.trim();
    }
    if (address !== undefined) {
      if (typeof address !== "string" || address.trim() === "") {
        return res.status(400).json({
          success: false,
          msg: "Address must be a non-empty string",
          status: 400
        });
      }
      updateData.address = address.trim();
    }
    if (teacher_mobile !== undefined) {
      if (teacher_mobile && !/^[0-9]{10}$/.test(teacher_mobile)) {
        return res.status(400).json({
          success: false,
          msg: "Teacher mobile must be a valid 10-digit number",
          status: 400
        });
      }
      updateData.teacher_mobile = teacher_mobile;
    }
    if (status !== undefined) {
      if (![1, 2, 3].includes(Number(status))) {
        return res.status(400).json({
          success: false,
          msg: "Status must be 1, 2, or 3",
          status: 400
        });
      }
      updateData.status = Number(status);
    }

    // Check if any fields were provided to update
    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        msg: "No valid fields provided for update",
        status: 400
      });
    }

    // Find and update the teacher
    const teacher = await TeacherRegister.findByIdAndUpdate(
      teacherId,
      { $set: updateData },
      { new: true, runValidators: true }
    );

    // Check if teacher exists
    if (!teacher) {
      console.log("Teacher not found for teacherId:", teacherId);
      return res.status(404).json({
        success: false,
        msg: "Teacher not found",
        status: 404
      });
    }

    res.status(201).json({
      success: true,
      msg: "Teacher updated successfully",
      status: 201,
      data: {
        _id: teacher._id,
        teacher_name: teacher.teacher_name,
        gender: teacher.gender || null,
        dateOfBirth: teacher.dateOfBirth ? teacher.dateOfBirth.toISOString().split('T')[0] : null,
        dateOfJoining: teacher.dateOfJoining ? teacher.dateOfJoining.toISOString().split('T')[0] : null,
        department: teacher.department,
        designation: teacher.designation,
        address: teacher.address,
        teacher_mobile: teacher.teacher_mobile,
        status: teacher.status
      }
    });
  } catch (error) {
    console.error("Error in editTeacher:", error.message);
    res.status(500).json({
      success: false,
      msg: "Error updating teacher",
      status: 500,
      error: error.message
    });
  }
};


