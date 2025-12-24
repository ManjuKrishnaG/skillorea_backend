
import Student from "../../models/student_models/studentModel.js";
import Admin from "../../models/admin_models/adminModel.js";
import Parent from "../../models/Parent/parentModel.js";
import SuperAdmin from "../../models/super_admin_model.js";
import Doctorregistration from "../../models/super_admin_models/doctor/doctorregister/doctorregistration.model.js";
import Vendor from "../../models/super_admin_models/vendor/vendorRegistration/vendor.model.js";
import TeacherRegister from "../../models/TeacherModel/teacherRegisterModel.js";


const getMonday = (d) => {
  d = new Date(d);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(d.setDate(diff));
};




// Dashboard Widgets
export const adminDashboardWidgets = async (req, res) => {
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
      
    
      totalVendorCount,
      lastWeekVendorCount,
      presentWeekVendorCount,
      
 
      studentCounts,
      adminCounts,
      parentCounts,
      superAdminCounts,
      doctorCounts,
      vendorCounts,
      teacherCount
    ] = await Promise.all([

      Student.countDocuments(),
      Student.countDocuments({
        created_at: { $gte: lastWeekStart, $lt: lastWeekEnd }
      }),
      Student.countDocuments({
        created_at: { $gte: currentWeekStart, $lt: nextWeekStart }
      }),
      
  
      Vendor.countDocuments(),
      Vendor.countDocuments({
        createdAt: { $gte: lastWeekStart, $lt: lastWeekEnd }
      }),
      Vendor.countDocuments({
        createdAt: { $gte: currentWeekStart, $lt: nextWeekStart }
      }),
      
      Student.countDocuments(),
      Admin.countDocuments(),
      Parent.countDocuments(),
      SuperAdmin.countDocuments(),
      Doctorregistration.countDocuments(),
      Vendor.countDocuments(),
      TeacherRegister.countDocuments(),

    ]);


    const allUsersTotal = studentCounts + adminCounts + parentCounts + 
                         superAdminCounts + doctorCounts + vendorCounts +teacherCount;
    const allUsersLastWeek = lastWeekCountStudent + lastWeekVendorCount; 
    const allUsersCurrentWeek = presentWeekCountStudent + presentWeekVendorCount; 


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
      VenderCountdata: {
        totalVendorCount,
        lastWeekCount: lastWeekVendorCount,
        presentWeekCount: presentWeekVendorCount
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
export const admingetgraphyStudentCounts = async (req, res) => {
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
export const admingetUserCounts = async (req, res) => {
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
export const admingetVendorDoctorCounts = async (req, res) => {
  try {
    const [doctorCount, vendorCount, approvedDoctors, unapprovedDoctors, approvedVendors, unapprovedVendors] = 
      await Promise.all([
        Doctorregistration.countDocuments(),
        Vendor.countDocuments(),
        Doctorregistration.countDocuments({ approved_status: true }),
        Doctorregistration.countDocuments({ approved_status: { $ne: true } }),
        Vendor.countDocuments({ approved_status: true }),
        Vendor.countDocuments({ approved_status: { $ne: true } })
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
