import Student from "../../models/student_models/studentModel.js";
import RewardPoints from "../../models/Test_Model/rewardPoints.js";
import mongoose from "mongoose";
import crypto from "crypto";

// Points configuration
const POINTS_CONFIG = {
  APP_SHARE: 25,
  REFERRAL_SIGNUP: 5000,
  REFERRAL_BONUS_REFERRER: 5000,
  REFERRAL_BONUS_NEW_USER: 1000
};

// Helper function to get current IST time
const getCurrentIST = () => {
  const now = new Date();
  const istOffset = 5.5 * 60 * 60 * 1000;
  return new Date(now.getTime() + istOffset);
};

// Helper function to generate 8-digit referral code
const generateReferralCode = () => {
  return crypto
    .randomBytes(4)
    .toString("hex")
    .slice(0, 8)
    .toUpperCase();
};


export const shareAppWithReferral = async (req, res) => {
  try {
    // Authentication check
    const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
    const sub = req.user?.sub;
 
    if (!token) {
      return res.status(401).json({
        status: false,
        statusCode: 401,
        msg: "No access token found. User is not logged in."
      });
    }
 
    // Find authenticated student with virtuals
    const sharingStudent = await Student.findOne({ cognito_sub: sub })
      .populate("student_grade_name")
      .populate("role_id", "role_name")
      .lean({ virtuals: true });
 
    if (!sharingStudent) {
      return res.status(404).json({
        status: false,
        statusCode: 404,
        msg: "Student not found",
        details: `No student found with Cognito sub: ${sub}`
      });
    }
 
    // Check if existing referral code is still valid
    const currentIST = getCurrentIST();
    if (
      sharingStudent.referral_code &&
      sharingStudent.referral_code_expiration &&
      new Date(sharingStudent.referral_code_expiration) > currentIST
    ) {
      // Platform links
      const webLink = sharingStudent.referral_link || "https://www.skillorea.test.ktig.info/";
      const iosLink = "https://apps.apple.com/in/app/skillorea/id6744912575";
      const androidLink = "https://play.google.com/store/apps/details?id=com.skill.orea&pli=1";
     
      // Platform-specific messages using student_name virtual
      const webMessage = `🌐 Join me on SkillOrea Web!\n\nI'm ${sharingStudent.student_first_name} and I love this learning platform!\n\n🔗 Sign up here: ${webLink}\n\nUse my referral code: ${sharingStudent.referral_code}`;
     
      const iosMessage = `📱 Get SkillOrea on iOS!\n\nHi! I'm ${sharingStudent.student_first_name} and I recommend this amazing learning app.\n\n🍎 Download: ${iosLink}\n\nUse my code: ${sharingStudent.referral_code} for bonus points!`;
     
      const androidMessage = `📱 Get SkillOrea on Android!\n\nHey! I'm ${sharingStudent.student_first_name} and this app has helped me learn so much.\n\n🤖 Download: ${androidLink}\n\nUse my code: ${sharingStudent.referral_code} for special bonuses!`;
     
      const combinedMessage = `📚 Join me on SkillOrea!\n\nI'm ${sharingStudent.student_first_name} and I love this learning app!\n\n🔗 Web: ${webLink}\n📱 Mobile Apps:\n   iOS: ${iosLink}\n   Android: ${androidLink}\n\nUse my referral code: ${sharingStudent.referral_code}`;
 
      return res.status(201).json({
        status: true,
        statusCode: 201,
        msg: "Existing referral code is still valid",
        new_referral_code: sharingStudent.referral_code,
        referral_link: webLink,
        ios_app_link: iosLink,
        android_app_link: androidLink,
        share_messages: {
          web: webMessage,
          ios: iosMessage,
          android: androidMessage,
          combined: combinedMessage
        },
        points_awarded: 0,
        expires_at: sharingStudent.referral_code_expiration
      });
    }
 
    // Generate unique 8-digit referral code
    let newReferralCode = generateReferralCode();
    let existingStudent = await Student.findOne({ referral_code: newReferralCode });
    while (existingStudent) {
      newReferralCode = generateReferralCode();
      existingStudent = await Student.findOne({ referral_code: newReferralCode });
    }
 
    // Platform links
    const webLink = "https://www.skillorea.test.ktig.info/";
    const iosLink = "https://apps.apple.com/in/app/skillorea/id6744912575";
    const androidLink = "https://play.google.com/store/apps/details?id=com.skill.orea&pli=1";
    const referralCodeExpiration = new Date(currentIST.getTime() + 24 * 60 * 60 * 1000);
 
    // Platform-specific messages for new referral code using student_name
    const webMessage = `🌐 Join me on SkillOrea Web!\n\nI'm ${sharingStudent.student_name} and I love this learning platform!\n\n🔗 Sign up here: ${webLink}\n\nUse my new referral code: ${newReferralCode}`;
   
    const iosMessage = `📱 Get SkillOrea on iOS!\n\nHi! I'm ${sharingStudent.student_name} and I recommend this amazing learning app.\n\n🍎 Download: ${iosLink}\n\nUse my new code: ${newReferralCode} for bonus points!`;
   
    const androidMessage = `📱 Get SkillOrea on Android!\n\nHey! I'm ${sharingStudent.student_name} and this app has helped me learn so much.\n\n🤖 Download: ${androidLink}\n\nUse my new code: ${newReferralCode} for special bonuses!`;
   
    const combinedMessage = `📚 Join me on SkillOrea!\n\nI'm ${sharingStudent.student_name} and I love this learning app!\n\n🔗 Web: ${webLink}\n📱 Mobile Apps:\n   iOS: ${iosLink}\n   Android: ${androidLink}\n\nUse my new referral code: ${newReferralCode}`;
 
    const session = await mongoose.startSession();
    session.startTransaction();
 
    try {
      // Check if this is the first share
      const isFirstShare = !sharingStudent.referral_code && !sharingStudent.referral_link;
 
      // Prepare Student update
      const studentUpdate = {
        $set: {
          referral_code: newReferralCode,
          referral_link: webLink,
          referral_code_expiration: referralCodeExpiration,
          referral_count: sharingStudent.referral_count || 0
        }
      };
 
      if (isFirstShare) {
        studentUpdate.$inc = { points: POINTS_CONFIG.APP_SHARE };
        studentUpdate.$push = {
          point_history: {
            points: POINTS_CONFIG.APP_SHARE,
            type: "APP_SHARE",
            date: currentIST,
            description: `Generated new referral link: ${webLink}`
          }
        };
 
        // Update RewardPoints only for first share
        const today = currentIST.toISOString().split('T')[0];
        await RewardPoints.findOneAndUpdate(
          { studentId: sharingStudent._id },
          {
            $inc: { rewardPoints: POINTS_CONFIG.APP_SHARE },
            $push: {
              otherActivities: {
                activityName: "ReferralFriends",
                referenceId: newReferralCode,
                title: "Generated Referral Link",
                date: today,
                points: POINTS_CONFIG.APP_SHARE,
                meta: {
                  webLink,
                  iosLink,
                  androidLink,
                  expiresAt: referralCodeExpiration
                }
              },
              dailyPoints: {
                $each: [{ timeKey: today, points: POINTS_CONFIG.APP_SHARE }],
                $slice: -30
              },
              monthlyPoints: {
                $each: [{ timeKey: today.slice(0, 7), points: POINTS_CONFIG.APP_SHARE }],
                $slice: -12
              },
              yearlyPoints: {
                $each: [{ timeKey: today.slice(0, 4), points: POINTS_CONFIG.APP_SHARE }],
                $slice: -5
              }
            },
            $set: { updatedAt: currentIST }
          },
          { upsert: true, session }
        );
      } else {
        // For subsequent shares, just update the referral code info in RewardPoints
        await RewardPoints.findOneAndUpdate(
          { studentId: sharingStudent._id },
          {
            $set: {
              "otherActivities.$[elem].referenceId": newReferralCode,
              "otherActivities.$[elem].meta.webLink": webLink,
              "otherActivities.$[elem].meta.iosLink": iosLink,
              "otherActivities.$[elem].meta.androidLink": androidLink,
              "otherActivities.$[elem].meta.expiresAt": referralCodeExpiration,
              updatedAt: currentIST
            }
          },
          {
            arrayFilters: [{ "elem.activityName": "ReferralFriends" }],
            session
          }
        );
      }
 
      // Update Student
      await Student.updateOne(
        { _id: sharingStudent._id },
        studentUpdate
      ).session(session);
 
      await session.commitTransaction();
 
      res.status(201).json({
        status: true,
        statusCode: 201,
        msg: isFirstShare
          ? `Successfully generated referral link and awarded ${POINTS_CONFIG.APP_SHARE} points`
          : `Successfully generated new referral link (no points awarded)`,
        new_referral_code: newReferralCode,
        referral_link: webLink,
        ios_app_link: iosLink,
        android_app_link: androidLink,
        share_messages: {
          web: webMessage,
          ios: iosMessage,
          android: androidMessage,
          combined: combinedMessage
        },
        points_awarded: isFirstShare ? POINTS_CONFIG.APP_SHARE : 0,
        expires_at: referralCodeExpiration
      });
 
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
 
  } catch (error) {
    res.status(500).json({
      status: false,
      statusCode: 500,
      msg: "Internal server error",
      error: error.message
    });
  }
};
 

export const handleReferralSignup = async (req, res) => {
  try {
    const { referral_code, new_student_data } = req.body;

    // Validate inputs
    if (!referral_code || !new_student_data) {
      return res.status(400).json({ message: "Referral code and new student data are required" });
    }

    // Find referrer by referral code and check expiration
    const currentIST = getCurrentIST();
    const referrer = await Student.findOne({
      referral_code,
      referral_code_expiration: { $gt: currentIST }
    });

    if (!referrer) {
      return res.status(404).json({ message: "Invalid or expired referral code" });
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      // Create new student
      const newStudent = await Student.create([{
        ...new_student_data,
        referred_by: referrer._id,
        points: POINTS_CONFIG.REFERRAL_BONUS_NEW_USER
      }], { session });

      // Update referrer's points and referral count
      await Student.updateOne(
        { _id: referrer._id },
        {
          $inc: {
            points: POINTS_CONFIG.REFERRAL_BONUS_REFERRER,
            referral_count: 1
          },
          $push: {
            point_history: {
              points: POINTS_CONFIG.REFERRAL_BONUS_REFERRER,
              type: "REFERRAL_SUCCESS",
              date: currentIST,
              description: `Referred new student: ${newStudent[0].student_id || newStudent[0]._id}`
            }
          }
        }
      ).session(session);

      // Update RewardPoints for referrer
      const today = currentIST.toISOString().split('T')[0];
      await RewardPoints.findOneAndUpdate(
        { studentId: referrer._id },
        {
          $inc: { rewardPoints: POINTS_CONFIG.REFERRAL_BONUS_REFERRER },
          $push: {
            otherActivities: {
              activityName: "ReferralFriends",
              referenceId: referral_code,
              title: "Successful Referral",
              date: today,
              points: POINTS_CONFIG.REFERRAL_BONUS_REFERRER,
              meta: { referredStudentId: newStudent[0]._id }
            },
            dailyPoints: {
              $each: [{ timeKey: today, points: POINTS_CONFIG.REFERRAL_BONUS_REFERRER }],
              $slice: -30
            },
            monthlyPoints: {
              $each: [{ timeKey: today.slice(0, 7), points: POINTS_CONFIG.REFERRAL_BONUS_REFERRER }],
              $slice: -12
            },
            yearlyPoints: {
              $each: [{ timeKey: today.slice(0, 4), points: POINTS_CONFIG.REFERRAL_BONUS_REFERRER }],
              $slice: -5
            }
          },
          $set: { updatedAt: currentIST }
        },
        { upsert: true, session }
      );

      // Update RewardPoints for new student
      await RewardPoints.findOneAndUpdate(
        { studentId: newStudent[0]._id },
        {
          $inc: { rewardPoints: POINTS_CONFIG.REFERRAL_BONUS_NEW_USER },
          $push: {
            otherActivities: {
              activityName: "ReferralFriends",
              referenceId: referral_code,
              title: "Signed Up with Referral",
              date: today,
              points: POINTS_CONFIG.REFERRAL_BONUS_NEW_USER,
              meta: { referrerId: referrer._id }
            },
            dailyPoints: {
              $each: [{ timeKey: today, points: POINTS_CONFIG.REFERRAL_BONUS_NEW_USER }],
              $slice: -30
            },
            monthlyPoints: {
              $each: [{ timeKey: today.slice(0, 7), points: POINTS_CONFIG.REFERRAL_BONUS_NEW_USER }],
              $slice: -12
            },
            yearlyPoints: {
              $each: [{ timeKey: today.slice(0, 4), points: POINTS_CONFIG.REFERRAL_BONUS_NEW_USER }],
              $slice: -5
            }
          },
          $set: { updatedAt: currentIST }
        },
        { upsert: true, session }
      );

      await session.commitTransaction();

      res.status(201).json({
        message: "Successfully signed up with referral",
        new_student_id: newStudent[0].student_id || newStudent[0]._id,
        points_awarded_to_new_user: POINTS_CONFIG.REFERRAL_BONUS_NEW_USER,
        points_awarded_to_referrer: POINTS_CONFIG.REFERRAL_BONUS_REFERRER
      });

    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }

  } catch (error) {
 
    res.status(500).json({
      message: error.message
    });
  }
};