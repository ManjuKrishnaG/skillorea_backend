
import Student from "../../../models/student_models/studentModel.js";
import Admin from "../../../models/admin_models/adminModel.js";
import Parent from "../../../models/Parent/parentModel.js";
import SuperAdmin from "../../../models/super_admin_model.js";
import Doctorregistration from "../../../models/super_admin_models/doctor/doctorregister/doctorregistration.model.js";
import VendorMou from "../../../models/super_admin_models/vendor/mou/mou.model.js";
import TeacherRegister from "../../../models/TeacherModel/teacherRegisterModel.js";
import Role from "../../../models/roles_models/rolesModel.js"; 


const getMonday = (d) => {
  d = new Date(d);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(d.setDate(diff));
};




// Dashboard Widgets
export const superAdminDashboardWidgets = async (req, res) => {
  try {
    const today = new Date();
    
    const currentWeekStart = getMonday(new Date(today));
    const nextWeekStart = new Date(currentWeekStart);
    nextWeekStart.setDate(currentWeekStart.getDate() + 7);
    const lastWeekStart = new Date(currentWeekStart);
    lastWeekStart.setDate(currentWeekStart.getDate() - 7);
    const lastWeekEnd = new Date(currentWeekStart);

    const [
      totalCountStudent,
      lastWeekCountStudent,
      presentWeekCountStudent,
      
      totalVendorMouCount,
      lastWeekVendorMouCount,
      presentWeekVendorMouCount,
      
      studentCounts,
      adminCounts,
      parentCounts,
      superAdminCounts,
      doctorCounts,
      vendorMouCounts,
      teacherCount
    ] = await Promise.all([

      Student.countDocuments(),
      Student.countDocuments({
        created_at: { $gte: lastWeekStart, $lt: lastWeekEnd }
      }),
      Student.countDocuments({
        created_at: { $gte: currentWeekStart, $lt: nextWeekStart }
      }),
      
      VendorMou.countDocuments(),
      VendorMou.countDocuments({
        createdAt: { $gte: lastWeekStart, $lt: lastWeekEnd }
      }),
      VendorMou.countDocuments({
        createdAt: { $gte: currentWeekStart, $lt: nextWeekStart }
      }),
      
      Student.countDocuments(),
      Admin.countDocuments(),
      Parent.countDocuments(),
      SuperAdmin.countDocuments(),
      Doctorregistration.countDocuments(),
      VendorMou.countDocuments(),
      TeacherRegister.countDocuments(),

    ]);

    const allUsersTotal = studentCounts + adminCounts + parentCounts + 
                         superAdminCounts + doctorCounts + vendorMouCounts + teacherCount;
    const allUsersLastWeek = lastWeekCountStudent + lastWeekVendorMouCount; 
    const allUsersCurrentWeek = presentWeekCountStudent + presentWeekVendorMouCount; 

    const response = {
      StudentCountdata: {
        totalCountStudent,
        lastWeekCountStudent,
        presentWeekCountStudent
      },
      getalluserdata: {
        totals: {
          allUsers: allUsersTotal,
          lastWeek: allUsersLastWeek,
          currentWeek: allUsersCurrentWeek
        }
      },
      VendorMouCountdata: {
        totalVendorMouCount,
        lastWeekCount: lastWeekVendorMouCount,
        presentWeekCount: presentWeekVendorMouCount
      }
    };

    res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "All user statistics fetched successfully",
      data: response
    });

  } catch (error) {
    res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Failed to fetch consolidated user statistics",
      error: error.message
    });
  }
};


//graph get all student 
export const getgraphyStudentCounts = async (req, res) => {
  try {
    const { year } = req.body; 
    const selectedYear = year || new Date().getFullYear();

    const startOfYear = new Date(selectedYear, 0, 1); 
    const endOfYear = new Date(selectedYear + 1, 0, 1); 

    const monthlyCounts = await Student.aggregate([
      {
        $match: {
          created_at: { $gte: startOfYear, $lt: endOfYear }
        }
      },
      {
        $group: {
          _id: { $month: "$created_at" },
          count: { $sum: 1 }
        }
      },
      {
        $sort: { "_id": 1 }
      },
      {
        $project: {
          month: "$_id",
          count: 1,
          _id: 0
        }
      }
    ]);

    const allMonths = Array.from({ length: 12 }, (_, i) => i + 1);
    const completeCounts = allMonths.map(month => {
      const found = monthlyCounts.find(item => item.month === month);
      return {
        month,
        count: found ? found.count : 0,
        monthName: new Date(selectedYear, month - 1, 1).toLocaleString('default', { month: 'short' })
      };
    });

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: `Monthly student counts for year ${selectedYear}`,
      data: {
        monthlyCounts: completeCounts,
        year: selectedYear
      }
    });

  } catch (error) {
    return res.status(500).json({
      status: "error",
      code: 500,
      message: "Failed to fetch monthly student counts",
      error: error.message
    });
  }
};


// User Count Admin ,Parent & Teacher
export const getUserCounts = async (req, res) => {
  try {
    const [adminCount, parentCount, teacherCount] = await Promise.all([
      Admin.countDocuments(),
      Parent.countDocuments(),
      TeacherRegister.countDocuments(),
    ]);

    const totalUsers = adminCount + parentCount + teacherCount;

    return res.status(201).json({
      status: true,
      statusCode: 201,
      message: "User counts retrieved successfully",
      data: {
        adminCount,
        parentCount,
        teacherCount,
        totalUsers,
      },
    });

  } catch (error) {
    return res.status(500).json({
      status: false,
      statusCode: 500,
      message: "Internal server error while fetching user counts",
      error: {
        name: error.name,
        message: error.message,
      },
    });
  }
};

// Vendor and Doctor Counts
export const getVendorDoctorCounts = async (req, res) => {
  try {
    const [doctorCount, vendorCount, approvedDoctors, unapprovedDoctors, approvedVendors, unapprovedVendors] = 
      await Promise.all([
        Doctorregistration.countDocuments(),
        VendorMou.countDocuments(),
        Doctorregistration.countDocuments({ approved_status: true }),
        Doctorregistration.countDocuments({ approved_status: { $ne: true } }),
        VendorMou.countDocuments({ approved_status: true }),
        VendorMou.countDocuments({ approved_status: { $ne: true } })
      ]);

    const vendorDoctorTotalCount = doctorCount + vendorCount;

    return res.status(201).json({
      status: true,
      statusCode: 201,
      message: "Counts retrieved successfully",
      data: {
        doctors: {
          total: doctorCount,
          approved: approvedDoctors,
          unapproved: unapprovedDoctors
        },
        vendors: {
          total: vendorCount,
          approved: approvedVendors,
          unapproved: unapprovedVendors
        },
        vendorDoctorTotalCount
      },
    });

  } catch (error) {
    return res.status(500).json({
      status: false,
      statusCode: 500,
      message: "Failed to retrieve counts",
      error: {
        name: error.name,
        message: error.message
      },
    });
  }
};

// user Table (Super Admin ,Admin, Parent, Teacher, Vendor, Doctor)
export const getAllUsers = async (req, res) => {
  try {
    // First get all roles to map role IDs to names
    const roles = await Role.find({});
    const roleMap = {};
    roles.forEach(role => {
      roleMap[role._id.toString()] = role.role_name;
    });

    const [students, admins, parents, teachers, vendors, doctors, superAdmins] = await Promise.all([
      Student.find({}).select("student_name student_email role_id status").lean(),
      Admin.find({}).select("adminname email role_id status").lean(),
      Parent.find({}).select("name email role status").lean(),
      TeacherRegister.find({}).select("teacher_name teacher_email role status").lean(),
      Vendor.find({}).select("vendor_name email approved_status").lean(),
      Doctorregistration.find({}).select("doctor_name email doctor_reg_status").lean(),
      SuperAdmin.find({}).select("superadminname email role_id").lean()
    ]);

    // Function to map status values to meaningful strings
    const mapStatus = (status) => {
      if (status === 1 || status === "1") return "Active";
      if (status === 2 || status === "2") return "Inactive";
      if (status === 3) return "Deleted";
      return status || "Active"; // Default to Active if status not provided
    };

    // Function to get role name from ID
    const getRoleName = (roleId) => {
      return roleMap[roleId] || roleId;
    };

    // Process each user type to standardize the response format
    const processUsers = (users, type) => {
      return users.map(user => ({
        name: user.student_name || user.adminname || user.name || user.teacher_name || user.vendor_name || user.doctor_name || user.superadminname,
        email: user.email || user.teacher_email || user.student_email,
        role: getRoleName(user.role_id || user.role),
        status: mapStatus(user.status || user.doctor_reg_status || user.approved_status),
        type: type
      }));
    };

    const allUsers = [
      ...processUsers(students, "Student"),
      ...processUsers(admins, "Admin"),
      ...processUsers(parents, "Parent"),
      ...processUsers(teachers, "Teacher"),
      ...processUsers(vendors, "Vendor"),
      ...processUsers(doctors, "Doctor"),
      ...processUsers(superAdmins, "SuperAdmin")
    ];

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "All users retrieved successfully",
      data: allUsers
    });

  } catch (error) {
    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Failed to retrieve all users",
      error: error.message
    });
  }
};