import StudentRegister from '../../models/student_models/studentModel.js';
import mongoose from "mongoose";


export const trailPeriodStatus = async (req, res) => {
    try {
        const { studentId } = req.body;
        
        if (!studentId) {
            return res.status(400).json({
                status: "error",
                statusCode: 400,
                message: "Student ID is required",
            });
        }

       
        const query = mongoose.Types.ObjectId.isValid(studentId) 
            ? { _id: studentId } 
            : { student_id: studentId };

        const student = await StudentRegister.findOne(query)
            .select('student_id student_first_name student_last_name trail_period subscription subscription_renewal');
        
        if (!student) {
            return res.status(404).json({
                status: "error",
                statusCode: 404,
                message: "Student not found",
            });
        }

        const now = new Date();
        
    
        let trailPeriodRemaining = { days: 0, hours: 0, minutes: 0 };
        let isTrailActive = false;
        let isTrailLastThreeDays = false;
        
        if (student.trail_period?.end_date) {
            const timeRemaining = Math.max(0, student.trail_period?.end_date - now);
            
            trailPeriodRemaining = {
                days: Math.floor(timeRemaining / (1000 * 60 * 60 * 24)),
                hours: Math.floor((timeRemaining % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
                minutes: Math.floor((timeRemaining % (1000 * 60 * 60)) / (1000 * 60))
            };
            
            isTrailActive = trailPeriodRemaining.days > 0 && !student.subscription.is_active;
            isTrailLastThreeDays = trailPeriodRemaining.days <= 3 && trailPeriodRemaining.days > 0;
        }

    
        let subscriptionRemaining = { days: 0 };
        if (student.subscription.is_active && student.subscription.end_date) {
            const timeRemaining = Math.max(0, student.subscription.end_date - now);
            subscriptionRemaining.days = Math.floor(timeRemaining / (1000 * 60 * 60 * 24));
        }

        // Update DB values
        const updatedStudent = await StudentRegister.findOneAndUpdate(
            query,
            {
                $set: {
                    'trail_period.remaining': trailPeriodRemaining,
                    'trail_period.last_three_days': isTrailLastThreeDays,
                    'subscription.remaining_days': subscriptionRemaining.days,
                    'subscription.renewal_required': !isTrailActive && !student.subscription.is_active,
                    'subscription_renewal': student.subscription.is_active 
                }
            },
            { new: true }
        ).select('student_id student_first_name student_last_name trail_period subscription subscription_renewal');
        
     
        const formatDate = (date) => {
            if (!date) return null;
            return date.toLocaleString('en-US', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                hour12: true
            });
        };

        res.status(201).json({
            status: "success",
            statusCode: 201,
            data: {
                student_id: updatedStudent.student_id,
                student_name: `${updatedStudent.student_first_name} ${updatedStudent.student_last_name}`,
                trail_period: {
                    is_active: isTrailActive,
                    formatted_start_date: formatDate(updatedStudent.trail_period?.start_date), 
                    formatted_end_date: formatDate(updatedStudent.trail_period?.end_date),
                    remaining: updatedStudent.trail_period?.remaining,
                    last_three_days: updatedStudent.trail_period?.last_three_days
                },
                subscription_renewal: updatedStudent.subscription_renewal
            }
        });
    } catch (error) {
        console.error('Error checking subscription status:', error);
        res.status(500).json({
            status: "error",
            statusCode: 500,
            message: "Failed to check subscription status",
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

export const subscriptionActivate = async (req, res) => {
    try {
        const { studentId } = req.body;

        if (!studentId) {
            return res.status(400).json({
                status: "error",
                statusCode: 400,
                message: "Student ID is required",
            });
        }

        const query = mongoose.Types.ObjectId.isValid(studentId) 
            ? { _id: studentId } 
            : { student_id: studentId };

        const student = await StudentRegister.findOne(query)
            .select('subscription student_first_name student_last_name trail_period');

        if (!student) {
            return res.status(404).json({
                status: "error",
                statusCode: 404,
                message: "Student not found",
            });
        }

        const now = new Date();
        
        // Check if subscription is already active
        if (student.subscription.is_active) {
            return res.status(400).json({
                status: "error",
                statusCode: 400,
                message: "Subscription is already active",
            });
        }

        // Calculate new subscription period (1 year)
        const startDate = now;
        const endDate = new Date(now);
        endDate.setFullYear(endDate.getFullYear() + 1);
        const daysRemaining = 365;

        // Update all subscription-related fields
        const updatedStudent = await StudentRegister.findOneAndUpdate(
            query,
            {
                $set: {
                    'subscription.is_active': true,
                    'subscription.start_date': startDate,
                    'subscription.end_date': endDate,
                    'subscription.remaining_days': daysRemaining,
                    'subscription.renewal_required': false
                }
            },
            { new: true }
        ).select('student_id student_first_name student_last_name subscription trail_period');

        // Format dates for response
        const formatDate = (date) => {
            if (!date) return null;
            return date.toLocaleString('en-US', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric'
            });
        };

        return res.status(200).json({
            status: "success",
            statusCode: 200,
            message: "Subscription activated successfully for 1 year",
            data: {
                student_id: updatedStudent.student_id,
                student_name: `${updatedStudent.student_first_name} ${updatedStudent.student_last_name}`,
                trail_period: {
                    is_active: false,
                    end_date: updatedStudent.trail_period?.end_date
                },
                subscription: {
                    is_active: true,
                    status: "active",
                    start_date: formatDate(updatedStudent.subscription.start_date),
                    end_date: formatDate(updatedStudent.subscription.end_date),
                    remaining_days: updatedStudent.subscription.remaining_days
                }
            }
        });

    } catch (error) {
        console.error("Error activating subscription:", error);
        res.status(500).json({
            status: "error",
            statusCode: 500,
            message: "Failed to activate subscription",
            error: process.env.NODE_ENV === "development" ? error.message : undefined,
        });
    }
};

export const subscriptionStatus = async (req, res) => {
  try {
    const { studentId } = req.body;

    if (!studentId) {
      return res.status(400).json({
        status: "error",
        statusCode: 400,
        message: "Student ID is required",
      });
    }

    // Find student by either MongoDB _id or custom student_id
    const query = mongoose.Types.ObjectId.isValid(studentId)
      ? { _id: studentId }
      : { student_id: studentId };

    const student = await StudentRegister.findOne(query).select(
      "student_id student_first_name student_last_name subscription subscription_renewal"
    );

    if (!student) {
      return res.status(404).json({
        status: "error",
        statusCode: 404,
        message: "Student not found",
      });
    }

    const now = new Date();
    let subscriptionRemaining = { days: 0, hours: 0, minutes: 0 };

    // Flags
    let last30Days = false;
    let last15Days = false;
    let last1Day = false;

    // Calculate subscription remaining time if active
    if (student.subscription.is_active && student.subscription.end_date) {
      const timeRemaining = Math.max(0, student.subscription.end_date - now);

      subscriptionRemaining = {
        days: Math.floor(timeRemaining / (1000 * 60 * 60 * 24)),
        hours: Math.floor(
          (timeRemaining % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)
        ),
        minutes: Math.floor((timeRemaining % (1000 * 60 * 60)) / (1000 * 60)),
      };

      // Set last-day flags
      last30Days =
        subscriptionRemaining.days <= 30 && subscriptionRemaining.days > 15;
      last15Days =
        subscriptionRemaining.days <= 15 && subscriptionRemaining.days > 1;
      last1Day =
        subscriptionRemaining.days <= 1 && subscriptionRemaining.days >= 0;
    }

    // Update DB with remaining days and flags
    const updatedStudent = await StudentRegister.findOneAndUpdate(
      query,
      {
        $set: {
          "subscription.remaining_days": subscriptionRemaining.days,
          "subscription.last_30_days": last30Days,
          "subscription.last_15_days": last15Days,
          "subscription.last_1_day": last1Day,
          subscription_renewal: student.subscription.is_active, // ✅ top-level field
        },
      },
      { new: true }
    ).select(
      "student_id student_first_name student_last_name subscription subscription_renewal"
    );

    // Format date function
    const formatDate = (date) => {
      if (!date) return null;
      return date.toLocaleString("en-US", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    };


    res.status(201).json({
      status: "success",
      statusCode: 201,
      data: {
        student_id: updatedStudent.student_id,
        student_name: `${updatedStudent.student_first_name} ${updatedStudent.student_last_name}`,
        subscription: {
          is_active: updatedStudent.subscription.is_active,

          formatted_start_date: formatDate(
            updatedStudent.subscription.start_date
          ),
          formatted_end_date: formatDate(updatedStudent.subscription.end_date),
          remaining: subscriptionRemaining,
          renewal_required: updatedStudent.subscription.renewal_required,
          last_30_days: updatedStudent.subscription.last_30_days,
          last_15_days: updatedStudent.subscription.last_15_days,
          last_1_day: updatedStudent.subscription.last_1_day,
        },
        subscription_renewal: updatedStudent.subscription_renewal,
      },
    });
  } catch (error) {
    console.error("Error checking subscription status:", error);
    res.status(500).json({
      status: "error",
      statusCode: 500,
      message: "Failed to check subscription status",
      error:
        process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
}; 
