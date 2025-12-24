
import studentModel from "../../models/student_models/studentModel.js";
import Student from "../../models/student_models/studentModel.js";
import DoctorTicket from "../../models/super_admin_models/doctor/tickets/doctorTicketsModel.js";
import YogaTestResponseModel from "../../models/super_admin_models/careerGrowth/yoga/yoga_testResponse.js";
import Vendor from "../..//models/super_admin_models/vendor/vendorRegistration/vendor.model.js"
import Category from "../../models/super_admin_models/vendor/category.model.js";
import Booking from "../../models/super_admin_models/vendor/club/bookingclub.model.js";
import localityModel from "../../models/super_admin_models/vendor/vendorRegistration/locality.model.js";
import mainCategory from "../../models/super_admin_models/vendor/vendorcategory.model.js"
import SkillDevelopment from "../../models/super_admin_models/careerGrowth/skillDevelopment/skill_development.model.js";
import cityModel from "../../models/CityModel.js"
import skillDevelopmentHistory from "../../models/super_admin_models/careerGrowth/skillDevelopmentHistory.js";
import Audio from "../../models/super_admin_models/careerGrowth/skillDevelopment/audio.model.js";
import Pdf from "../../models/super_admin_models/careerGrowth/skillDevelopment/pdf.model.js";
import pdfprogressModel from "../../models/super_admin_models/careerGrowth/skillDevelopment/pdfprogress.model.js";
import audio_ProgressModel from "../../models/super_admin_models/careerGrowth/skillDevelopment/audioprogress.model.js";
import SkillDevelopmentTestResponse from "../../models/super_admin_models/careerGrowth/skillDevelopment/skillDevelopment_test_responseModel.js";

import SkillDevelopmentDetail from "../../models/super_admin_models/careerGrowth/skillDevelopment/inner_skill.model.js";
import mongoose from "mongoose";
          



// Get Doctor Ticket for Student
export const get_doctor_ticket_student = async (req, res) => {
  try {
    // Validate and parse pagination parameters
    const page = parseInt(req.body.page) || 1;
    const limit = parseInt(req.body.limit) || 10;
    const skip = (page - 1) * limit;
    const searchQuery = req.body.searchQuery?.trim() || '';
    
    // Validate studentId
    const { studentId } = req.body;
    if (!studentId) {
      return res.status(400).json({
        statusCode: 400,
        message: "Student ID is required"
      });
    }

    // Find student
    const student = await studentModel.findById(studentId);
    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        message: "Student not found"
      });
    }

    // Build filter query
    let filterQuery = { email: student.student_email };
    
    if (searchQuery) {
      filterQuery = {
        ...filterQuery,
        $or: [
          { illness: { $regex: searchQuery, $options: 'i' } },
          { note: { $regex: searchQuery, $options: 'i' } }
        ]
      };
    }

    // Get tickets with pagination
    const totalTickets = await DoctorTicket.countDocuments(filterQuery);
    const getTickets = await DoctorTicket.find(filterQuery)
      .populate("speciality", "name")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    if (getTickets.length === 0) {
      return res.status(404).json({
        statusCode: 404,
        message: "No tickets found for this student"
      });
    }

    const totalPages = Math.ceil(totalTickets / limit);

    return res.status(201).json({
      statusCode: 201,
      message: "Tickets retrieved successfully",
      totalTickets,
      totalPages,
      currentPage: page,
      itemsPerPage: limit,
      data: getTickets
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error",
      error: error.message
    });
  }
};

// Yoga Histroy Controller
export const getYogaTestResponse = async (req, res) => {
  try {
    const { studentId, page = 1, limit = 10 } = req.body;

    // Validate studentId
    if (!studentId) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Student ID is required"
      });
    }

    // Convert page and limit to numbers and validate
    const pageNumber = parseInt(page, 10);
    const limitNumber = parseInt(limit, 10);

    if (pageNumber < 1) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Page number must be greater than 0"
      });
    }

    if (limitNumber < 1 || limitNumber > 100) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Limit must be between 1 and 100"
      });
    }

    // Calculate skip value for pagination
    const skip = (pageNumber - 1) * limitNumber;

    // Count total documents for pagination info
    const totalCount = await YogaTestResponseModel.countDocuments({ 
      studentId, 
      isCompleted: true 
    });

    // Calculate total pages
    const totalPages = Math.ceil(totalCount / limitNumber);

    // Find test responses with pagination
    const testResponse = await YogaTestResponseModel.find({ 
      studentId, 
      isCompleted: true 
    })
    .populate("yogaId", "yoga_video_title")
    .sort({ createdAt: -1 }) // Sort by creation date, newest first
    .skip(skip)
    .limit(limitNumber);

    // Check if page number is valid
    if (pageNumber > totalPages && totalCount > 0) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: `Page ${pageNumber} does not exist. Total pages: ${totalPages}`
      });
    }

    return res.status(200).json({
      statusCode: 200, 
      status: "success",
      message: "Yoga test results retrieved successfully",
      data: testResponse,
      pagination: {
        currentPage: pageNumber,
        totalPages: totalPages,
        totalCount: totalCount,
        limit: limitNumber,
        hasNextPage: pageNumber < totalPages,
        hasPreviousPage: pageNumber > 1
      }
    });

  } catch (error) {
    console.error("Error in getYogaTestResponse:", error);
    return res.status(500).json({
      statusCode: 500,
      status: "error",
      message: "Internal server error",
      error: error.message
    });
  }
};

// Controller to get audio completion percentage for a student
export const getAudioCompletionPercentage = async (req, res) => {
  try {
    const { studentId } = req.body;


    if (!studentId) {
      return res.status(400).json({
        statusCode: 400,
        status: "error",
        message: "Student ID is required"
      });
    }

  
    const student = await studentModel.findById(studentId);
    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        status: "error",
        message: "Student not found"
      });
    }

    const studentSkills = await skillDevelopmentHistory.find({ studentId });
    if (studentSkills.length === 0) {
      let message = "No course started yet";

      // Handle translation if needed
      if (student.langCode && student.langCode !== "en") {
        try {
          const request = {
            parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
            contents: [message],
            mimeType: "text/plain",
            sourceLanguageCode: "en",
            targetLanguageCode: student.langCode,
          };
          const [response] = await translationClient.translateText(request);
          message = response.translations[0].translatedText || message;
        } catch (err) {
        
        }
      }

      return res.status(201).json({
        statusCode: 201,
        status: "success",
        message,
        data: []
      });
    }

 
    const progressData = await Promise.all(
      studentSkills.map(async (record) => {
        const skillId = record.skillId;
        
        if (!mongoose.Types.ObjectId.isValid(skillId)) return null;

        const skill = await SkillDevelopment.findById(skillId).select("topic_title");
        if (!skill) return null;

    
        const [totalAudios, completedAudios] = await Promise.all([
          Audio.countDocuments({ skill_id: skillId }),
          audio_ProgressModel.countDocuments({
            student_id: studentId,
            skill_id: skillId,
            hear_status: 1
          })
        ]);

        // Get PDF progress
        const [totalPdfs, completedPdfs] = await Promise.all([
          Pdf.countDocuments({ skill_id: skillId }),
          pdfprogressModel.countDocuments({
            student_id: studentId,
            skill_id: skillId,
            read_status: "1"
          })
        ]);

      
        const testResponse = await SkillDevelopmentTestResponse.findOne({
          studentId,
          skillId
        });

        // Calculate percentages
        const audioPercentage = totalAudios > 0 
          ? Math.round((completedAudios / totalAudios) * 10000) / 100 
          : 0;
        
        const pdfPercentage = totalPdfs > 0 
          ? Math.round((completedPdfs / totalPdfs) * 10000) / 100 
          : 0;

        return {
          skillId,
          skillName: skill.topic_title,
          audioProgress: {
            total: totalAudios,
            completed: completedAudios,
            remaining: totalAudios - completedAudios,
            percentage: audioPercentage
          },
          pdfProgress: {
            total: totalPdfs,
            completed: completedPdfs,
            remaining: totalPdfs - completedPdfs,
            percentage: pdfPercentage
          },
          totalProgress: Math.max(audioPercentage, pdfPercentage),
          isCourseCompleted: testResponse?.isCompleted === true
        };
      })
    );

   
    const filteredData = progressData.filter(Boolean);

    if (student.langCode && student.langCode !== "en" && filteredData.length > 0) {
      try {
        const skillNames = filteredData.map(item => item.skillName);
        const request = {
          parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
          contents: skillNames,
          mimeType: "text/plain",
          sourceLanguageCode: "en",
          targetLanguageCode: student.langCode,
        };
        
        const [response] = await translationClient.translateText(request);
        response.translations.forEach((translation, index) => {
          filteredData[index].skillName = translation.translatedText;
        });
      } catch (err) {
        console.error("Translation error:", err.message);
      }
    }

    return res.status(201).json({
      status: "success",
      statusCode: 201,
      message: "Progress fetched successfully",
      data: filteredData
    });

  } catch (error) {

    return res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Internal server error",
      error: error.message
    });
  }
};

// Controller to get Sports bookings for a user
export const getBookingsforuser = async (req, res) => {
  try {
    const { user_id, search, page = 1, limit = 10 } = req.body;
    
    // Validate user_id
    if (!user_id) {
      return res.status(400).json({
        statusCode: 400,
        message: "User ID is required"
      });
    }

    // Check if user exists
    const student = await Student.findById(user_id);
    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        message: "Student not found"
      });
    }

    const filter = { user_id: student._id }; // Use student._id as the filter

    const totalCount = await Booking.countDocuments(filter);

    const bookings = await Booking.find(filter)
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .sort({ _id: -1 });

    if (bookings.length === 0) {
      return res.status(201).json({
        statusCode: 201,
        message: "No bookings found for this student",
        data: []
      });
    }

    // Extract IDs (simplified since we're only getting bookings for one student)
    const vendorIds = [...new Set(bookings.map(b => b.vendor_id))];
    const subcategoryIds = [...new Set(bookings.map(b => b.subcategory_id))];
    const localityIds = [...new Set(bookings.map(b => b.locality))];

    // Get vendors
    const vendors = await Vendor.find(
      { _id: { $in: vendorIds } },
      { _id: 1, academic_name: 1 }
    );
    const vendorMap = vendors.reduce((acc, v) => {
      acc[v._id.toString()] = v.academic_name || "Unknown";
      return acc;
    }, {});

    // Get categories
    const categories = await Category.find(
      { _id: { $in: subcategoryIds } },
      { _id: 1, category_id: 1, subcategory_name: 1 }
    );

    const mainCategoryIds = [...new Set(
      categories.map(c => c.category_id?.toString()).filter(Boolean)
    )];

    const mainCategories = await mainCategory.find(
      { _id: { $in: mainCategoryIds } },
      { _id: 1, category_name: 1 }
    );

    const mainCategoryMap = mainCategories.reduce((acc, cat) => {
      acc[cat._id.toString()] = cat.category_name || "Unknown";
      return acc;
    }, {});

    const categoryMap = categories.reduce((acc, subcat) => {
      const categoryId = subcat.category_id?.toString();
      acc[subcat._id.toString()] = {
        category_id: categoryId || null,
        category_name: mainCategoryMap[categoryId] || "Unknown",
        subcategory_name: subcat.subcategory_name || "Unknown",
      };
      return acc;
    }, {});

    // Get localities and cities
    const localities = await localityModel.find(
      { _id: { $in: localityIds } },
      { _id: 1, locality_name: 1, city_id: 1 }
    );

    const cityIds = [...new Set(
      localities.map(loc => loc.city_id?.toString()).filter(Boolean)
    )];

    const cities = await cityModel.find(
      { _id: { $in: cityIds } },
      { _id: 1, name: 1 }
    );

    const cityMap = cities.reduce((acc, city) => {
      acc[city._id.toString()] = city.name || "Unknown";
      return acc;
    }, {});

    const localityMap = localities.reduce((acc, loc) => {
      acc[loc._id.toString()] = {
        locality_name: loc.locality_name || "Unknown",
        city_name: loc.city_id ? cityMap[loc.city_id.toString()] || "Unknown" : "Unknown"
      };
      return acc;
    }, {});

    // Format bookings
    const formattedBookings = bookings.map((booking) => {
      const {
        _id, vendor_id, subcategory_id, locality, otp_verified, otp, ...rest
      } = booking._doc;

      const category = subcategory_id && categoryMap[subcategory_id.toString()] 
        ? categoryMap[subcategory_id.toString()] 
        : {
            category_id: null,
            category_name: "Unknown",
            subcategory_name: "Unknown"
          };

      const locData = localityMap[locality?.toString()] || {
        locality_name: "Unknown",
        city_name: "Unknown"
      };

      return {
        _id,
        student_name: student.student_name || "Unknown",
        academy_name: vendorMap[vendor_id?.toString()] || "Unknown",
        category_id: category.category_id,
        category_name: category.category_name,
        subcategory_name: category.subcategory_name,
        locality_name: locData.locality_name,
        city_name: locData.city_name,
        method: "UPI Payment",
        vendor_id,
        subcategory_id,
        locality,
        otp_verified,
        ...rest,
      };
    });

    // Apply search filter if provided
    let finalBookings = formattedBookings;
    if (search) {
      const searchLower = search.toLowerCase();
      finalBookings = formattedBookings.filter((booking) =>
        Object.values(booking).some(
          val => val && val.toString().toLowerCase().includes(searchLower)
      ));
    }

    return res.status(200).json({
      statusCode: 200,
      message: "Bookings retrieved successfully",
      data: {
        student: {
          _id: student._id,
          name: student.student_name
        },
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          totalRecords: totalCount,
          totalPages: Math.ceil(totalCount / limit)
        },
        bookings: finalBookings
      }
    });

  } catch (error) {
    console.error("Error in getBookingsforuser:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error",
      error: error.message
    });
  }
};

// Controller to get Sports bookings for the logged-in user
export const getBookingsForLoggedInUser = async (req, res) => {
  try {
    const { search, page = 1, limit = 10 } = req.body;

    // ✅ assume authentication middleware already set req.user._id
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        statusCode: 401,
        message: "Unauthorized: User not logged in",
      });
    }

    // Find student by req.user._id
    const student = await Student.findById(req.user._id);
    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        message: "Student not found",
      });
    }

    const filter = { user_id: student._id };

    const totalCount = await Booking.countDocuments(filter);

    const bookings = await Booking.find(filter)
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .sort({ _id: -1 });

    if (bookings.length === 0) {
      return res.status(200).json({
        statusCode: 200,
        message: "No bookings found for this student",
        data: {
          student: {
            _id: student._id,
            name: student.student_name,
          },
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            totalRecords: 0,
            totalPages: 0,
          },
          bookings: [],
        },
      });
    }

    // ---- SAME MAPPINGS AS YOUR ORIGINAL CODE ----
    const vendorIds = [...new Set(bookings.map((b) => b.vendor_id))];
    const subcategoryIds = [...new Set(bookings.map((b) => b.subcategory_id))];
    const localityIds = [...new Set(bookings.map((b) => b.locality))];

    const vendors = await Vendor.find(
      { _id: { $in: vendorIds } },
      { _id: 1, academic_name: 1 }
    );
    const vendorMap = vendors.reduce((acc, v) => {
      acc[v._id.toString()] = v.academic_name || "Unknown";
      return acc;
    }, {});

    const categories = await Category.find(
      { _id: { $in: subcategoryIds } },
      { _id: 1, category_id: 1, subcategory_name: 1 }
    );

    const mainCategoryIds = [
      ...new Set(categories.map((c) => c.category_id?.toString()).filter(Boolean)),
    ];

    const mainCategories = await mainCategory.find(
      { _id: { $in: mainCategoryIds } },
      { _id: 1, category_name: 1 }
    );

    const mainCategoryMap = mainCategories.reduce((acc, cat) => {
      acc[cat._id.toString()] = cat.category_name || "Unknown";
      return acc;
    }, {});

    const categoryMap = categories.reduce((acc, subcat) => {
      const categoryId = subcat.category_id?.toString();
      acc[subcat._id.toString()] = {
        category_id: categoryId || null,
        category_name: mainCategoryMap[categoryId] || "Unknown",
        subcategory_name: subcat.subcategory_name || "Unknown",
      };
      return acc;
    }, {});

    const localities = await localityModel.find(
      { _id: { $in: localityIds } },
      { _id: 1, locality_name: 1, city_id: 1 }
    );

    const cityIds = [
      ...new Set(localities.map((loc) => loc.city_id?.toString()).filter(Boolean)),
    ];

    const cities = await cityModel.find(
      { _id: { $in: cityIds } },
      { _id: 1, name: 1 }
    );

    const cityMap = cities.reduce((acc, city) => {
      acc[city._id.toString()] = city.name || "Unknown";
      return acc;
    }, {});

    const localityMap = localities.reduce((acc, loc) => {
      acc[loc._id.toString()] = {
        locality_name: loc.locality_name || "Unknown",
        city_name: loc.city_id
          ? cityMap[loc.city_id.toString()] || "Unknown"
          : "Unknown",
      };
      return acc;
    }, {});

    // Format bookings
    const formattedBookings = bookings.map((booking) => {
      const { _id, vendor_id, subcategory_id, locality, otp_verified, otp, ...rest } =
        booking._doc;

      const category =
        subcategory_id && categoryMap[subcategory_id.toString()]
          ? categoryMap[subcategory_id.toString()]
          : {
              category_id: null,
              category_name: "Unknown",
              subcategory_name: "Unknown",
            };

      const locData = localityMap[locality?.toString()] || {
        locality_name: "Unknown",
        city_name: "Unknown",
      };

      return {
        _id,
        student_name: student.student_name || "Unknown",
        academy_name: vendorMap[vendor_id?.toString()] || "Unknown",
        category_id: category.category_id,
        category_name: category.category_name,
        subcategory_name: category.subcategory_name,
        locality_name: locData.locality_name,
        city_name: locData.city_name,
        method: "UPI Payment",
        vendor_id,
        subcategory_id,
        locality,
        otp_verified,
        ...rest,
      };
    });

    // Apply search if needed
    let finalBookings = formattedBookings;
    if (search) {
      const searchLower = search.toLowerCase();
      finalBookings = formattedBookings.filter((booking) =>
        Object.values(booking).some(
          (val) => val && val.toString().toLowerCase().includes(searchLower)
        )
      );
    }

    return res.status(200).json({
      statusCode: 200,
      message: "Bookings retrieved successfully",
      data: {
        student: {
          _id: student._id,
          name: student.student_name,
        },
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          totalRecords: totalCount,
          totalPages: Math.ceil(totalCount / limit),
        },
        bookings: finalBookings,
      },
    });
  } catch (error) {
    console.error("Error in getBookingsForLoggedInUser:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error",
      error: error.message,
    });
  }
};



export const getAllSkill = async (req, res) => {
  try {
    const { studentId } = req.body; // Get student ID from URL params

    if (!studentId) {
      return res.status(400).json({
        statusCode: 400,
        success: false,
        message: "Student ID is required",
      });
    }

    const student = await studentModel
      .findById(studentId)
      .populate("student_grade_name")
      .populate("role_id", "role_name");

    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        success: false,
        message: "Student not found",
      });
    }

    // Fetch all skills sorted by skill_order
    const skills = await SkillDevelopment.find()
      .sort({ skill_order: 1 })
      .lean();

    if (!skills.length) {
      return res.status(404).json({
        statusCode: 404,
        success: false,
        message: "No skills found",
      });
    }

    // Group skills by skill_type and sort by book_order
    const groupedSkills = skills.reduce((acc, skill) => {
      const key = skill.skill_type.replace(/\s+/g, "_").toLowerCase(); // Normalize key
      if (!acc[key]) {
        acc[key] = [];
      }
      acc[key].push(skill);
      return acc;
    }, {});

    // Sort each skill type's array by book_order
    Object.keys(groupedSkills).forEach((key) => {
      groupedSkills[key].sort((a, b) => a.book_order - b.book_order);
    });

    // Translation logic
    let translatedSkills = groupedSkills;

    if (student.langCode && student.langCode !== "en") {
      // Collect texts to translate
      const textsToTranslate = [];
      const textIndexMap = new Map(); // To map back translated texts

      Object.keys(groupedSkills).forEach((skillType) => {
        groupedSkills[skillType].forEach((skill, skillIndex) => {
          // Add skill title if exists
          if (skill.skill_title) {
            const textIndex = textsToTranslate.length;
            textsToTranslate.push(skill.skill_title);
            textIndexMap.set(textIndex, {
              type: "skill_title",
              skillType,
              skillIndex,
              originalText: skill.skill_title,
            });
          }

          // Add skill description if exists
          if (skill.skill_description) {
            const textIndex = textsToTranslate.length;
            textsToTranslate.push(skill.skill_description);
            textIndexMap.set(textIndex, {
              type: "skill_description",
              skillType,
              skillIndex,
              originalText: skill.skill_description,
            });
          }

          // Add skill type if exists
          if (skill.skill_type) {
            const textIndex = textsToTranslate.length;
            textsToTranslate.push(skill.skill_type);
            textIndexMap.set(textIndex, {
              type: "skill_type",
              skillType,
              skillIndex,
              originalText: skill.skill_type,
            });
          }

          // Add duration if exists
          if (skill.duration) {
            const textIndex = textsToTranslate.length;
            textsToTranslate.push(skill.duration);
            textIndexMap.set(textIndex, {
              type: "duration",
              skillType,
              skillIndex,
              originalText: skill.duration,
            });
          }

          // Add topic title if exists
          if (skill.topic_title) {
            const textIndex = textsToTranslate.length;
            textsToTranslate.push(skill.topic_title);
            textIndexMap.set(textIndex, {
              type: "topic_title",
              skillType,
              skillIndex,
              originalText: skill.topic_title,
            });
          }
        });
      });

      // Translate texts if there are any
      if (textsToTranslate.length > 0) {
        try {
          const request = {
            parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
            contents: textsToTranslate,
            mimeType: "text/plain",
            sourceLanguageCode: "en",
            targetLanguageCode: student.langCode,
          };

          // Call your translation service here
          const [response] = await translationClient.translateText(request);
          const translatedTexts = response.translations.map(
            (t) => t.translatedText
          );

          // Create a deep copy of groupedSkills for translation
          translatedSkills = JSON.parse(JSON.stringify(groupedSkills));

          // Map translated texts back to their positions
          translatedTexts.forEach((translatedText, index) => {
            const mapping = textIndexMap.get(index);
            if (mapping) {
              const { type, skillType, skillIndex, originalText } = mapping;

              if (type === "skill_title") {
                translatedSkills[skillType][skillIndex].skill_title =
                  translatedText;
                translatedSkills[skillType][skillIndex].skill_titleOriginal =
                  originalText;
              } else if (type === "skill_description") {
                translatedSkills[skillType][skillIndex].skill_description =
                  translatedText;
                translatedSkills[skillType][
                  skillIndex
                ].skill_descriptionOriginal = originalText;
              } else if (type === "skill_type") {
                translatedSkills[skillType][skillIndex].skill_type =
                  translatedText;
                translatedSkills[skillType][skillIndex].skill_typeOriginal =
                  originalText;
              } else if (type === "duration") {
                translatedSkills[skillType][skillIndex].duration =
                  translatedText;
                translatedSkills[skillType][skillIndex].durationOriginal =
                  originalText;
              } else if (type === "topic_title") {
                translatedSkills[skillType][skillIndex].topic_title =
                  translatedText;
                translatedSkills[skillType][skillIndex].topic_titleOriginal =
                  originalText;
              }
            }
          });
        } catch (translationError) {
          console.error("Translation error:", translationError);
          // If translation fails, use original skills
          translatedSkills = groupedSkills;
        }
      }
    }

    return res.status(201).json({
      statusCode: 201,
      success: true,
      message: "Skills data retrieved successfully",
      skills: translatedSkills,
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      success: false,
      message: "Internal server error",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};


export const getInnerSkill = async (req, res) => {
  try {
    const { studentId } = req.body;

    if (!studentId) {
      return res.status(400).json({
        statusCode: 400,
        success: false,
        message: "Student ID is required",
      });
    }

    const student = await studentModel.findById(studentId);

    if (!student) {
      return res.status(404).json({
        statusCode: 404,
        success: false,
        message: "Student not found",
      });
    }

    const skill = await SkillDevelopmentDetail.findOne({
      skill_id: req.params.id,
    });

    if (!skill) {
      return res.status(404).json({
        statusCode: 404,
        error: "Skill not found",
      });
    }

    const audioCount = await Audio.countDocuments({ skill_id: req.params.id });
    const pdfCount = await Pdf.countDocuments({ skill_id: req.params.id });

    const cleanArray = (data) => {
      if (!data) return [];
      if (typeof data === "object" && !Array.isArray(data)) {
        return Object.values(data);
      }
      if (typeof data === "string") {
        try {
          data = JSON.parse(data);
        } catch {
          data = data.split(",");
        }
      }
      if (Array.isArray(data)) {
        return data.map((item) =>
          item.toString().replace(/^\"|\"$/g, "").trim()
        );
      }
      return [];
    };

    const objectivesOriginal = cleanArray(skill.objectives);
    const skillsGainOriginal = cleanArray(skill.skills_gain);
    const descriptionTitleOriginal = skill.description_title || "";
    const descriptionOriginal = skill.description || "";

    // Defaults (in case no translation needed)
    let description_title = descriptionTitleOriginal;
    let description = descriptionOriginal;
    let objectives = [...objectivesOriginal];
    let skills_gain = [...skillsGainOriginal];

    if (student.langCode && student.langCode !== "en") {
      const textsToTranslate = [
        descriptionTitleOriginal,
        descriptionOriginal,
        ...objectivesOriginal,
        ...skillsGainOriginal,
      ];

      try {
        const request = {
          parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
          contents: textsToTranslate,
          mimeType: "text/plain",
          sourceLanguageCode: "en",
          targetLanguageCode: student.langCode,
        };

        const [response] = await translationClient.translateText(request);
        const translated = response.translations.map((t) => t.translatedText);

        description_title = translated[0];
        description = translated[1];
        objectives = translated.slice(2, 2 + objectivesOriginal.length);
        skills_gain = translated.slice(2 + objectivesOriginal.length);
      } catch (err) {
        console.error("Translation error (getInnerSkill):", err.message);
      }
    }

    return res.status(201).json({
      statusCode: 201,
      success: "Skill data retrieved successfully",
      skill: {
        ...skill._doc,
        description_title,
        description,
        objectives,
        skills_gain,
        // original values
        description_title_original: descriptionTitleOriginal,
        description_original: descriptionOriginal,
        objectives_original: objectivesOriginal,
        skills_gain_original: skillsGainOriginal,
      },
      audioCount,
      pdfCount,
    });
  } catch (error) {
    res.status(500).json({
      statusCode: 500,
      success: false,
      message: "Failed to fetch skill",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};


export const getAllAudio = async (req, res) => {
  try {
    const { student_id, skill_id } = req.body;

    if (!student_id || !skill_id) {
      return res.status(400).json({
        statusCode: 400,
        message: "student_id and skill_id are required",
      });
    }

    const student = await studentModel.findById(student_id);
    const langCode = student?.langCode || "en";

    const allAudio = await Audio.find({ skill_id });
    const transcript = await SkillDevelopmentDetail.findOne({ skill_id });
    const image = transcript?.transcript_image || null;

    if (!allAudio.length) {
      return res.status(404).json({
        statusCode: 404,
        error: "No audio found for this skill_id",
      });
    }

    // Prepare for translation
    const originalTitles = allAudio.map(a => a.audio_title || "Untitled");
    let translatedTitles = [...originalTitles];

    if (langCode !== "en" && originalTitles.length) {
      try {
        const request = {
          parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
          contents: originalTitles,
          mimeType: "text/plain",
          sourceLanguageCode: "en",
          targetLanguageCode: langCode,
        };

        const [response] = await translationClient.translateText(request);
        translatedTitles = response.translations.map((t) => t.translatedText);
      } catch (err) {
        console.error("Translation failed:", err.message);
        // Use original titles if translation fails
      }
    }

    const heardAudios = await audio_ProgressModel.find({
      student_id,
      skill_id,
      hear_status: 1,
    });

    const heardAudioIds = new Set(
      heardAudios.map((audio) => audio.audio_id.toString())
    );

    // Final audio formatting
    const updatedAudio = allAudio.map((audio, index) => {
      return {
        ...audio.toObject(),
        hear_status: heardAudioIds.has(audio._id.toString()) ? 1 : 0,
        audio_title_original: originalTitles[index],
        audio_title: translatedTitles[index],
      };
    });


    return res.status(201).json({
      statusCode: 201,
      success: "Audio data retrieved successfully",
      audio: updatedAudio,
      transcript_image: image,
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      error: "Failed to fetch audio",
      details: error.message,
    });
  }
};

export const readAllPdf = async (req, res) => {
  try {
    const { student_id, skill_id } = req.body;

    if (!student_id || !skill_id) {
      return res.status(400).json({
        statusCode: 400,
        message: "student_id and skill_id are required",
      });
    }

    const student = await studentModel.findById(student_id);
    const langCode = student?.langCode || "en";

    const Allpdf = await Pdf.find({ skill_id });

    if (!Allpdf.length) {
      return res.status(404).json({
        statusCode: 404,
        error: "No PDFs found for this skill",
      });
    }

    const readPdfs = await pdfprogressModel.find({
      student_id,
      skill_id,
      read_status: 1,
    });

    const readPdfIds = new Set(readPdfs.map((pdf) => pdf.pdf_id.toString()));

    // Prepare original titles for translation
    const originalTitles = Allpdf.map((p) => p.pdf_title || "Untitled");
    let translatedTitles = [...originalTitles];

    if (langCode !== "en" && originalTitles.length > 0) {
      try {
        const request = {
          parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
          contents: originalTitles,
          mimeType: "text/plain",
          sourceLanguageCode: "en",
          targetLanguageCode: langCode,
        };

        const [response] = await translationClient.translateText(request);
        translatedTitles = response.translations.map((t) => t.translatedText);
      } catch (err) {
  
      }
    }

    const updatedPdfs = Allpdf.map((pdf, index) => {
      const isRead = readPdfIds.has(pdf._id.toString()) ? 1 : 0;
      return {
        ...pdf.toObject(),
        read_status: isRead,
        pdf_title_original: originalTitles[index],
        pdf_title: translatedTitles[index],
      };
    });




    return res.status(201).json({
      statusCode: 201,
      success: "Skill data retrieved successfully",
      Allpdf: updatedPdfs,
    });
  } catch (error) {
    res.status(500).json({
      error: "Failed to fetch skill",
      details: error.message,
    });
  }
};