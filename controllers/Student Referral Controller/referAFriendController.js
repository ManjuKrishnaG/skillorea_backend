import RefferModel from "../../models/student_models/refferAFriend_Model.js";
import studentModel from "../../models/student_models/studentModel.js";
import crypto from "crypto"
import rewardPoints from "../../models/Test_Model/rewardPoints.js";
import moment from "moment-timezone";


const generateReferralCode = () => {
    const date = new Date();
    const datePart = date
        .toISOString()
        .slice(2, 10)
        .replace(/-/g, "");

    const randomPart = crypto
        .randomBytes(3)
        .toString("hex")
        .toUpperCase();

    return `${datePart}${randomPart}`;
};

const getCurrentIST = () => {
    const now = new Date();
    const istOffset = 5.5 * 60 * 60 * 1000;
    return new Date(now.getTime() + istOffset);
};


export const generate_referral_code = async (req, res) => {
    const sub = req.user?.sub;

    if (!sub) {
        return res.status(401).json({
            statusCode: 401,
            message: "Cognito sub is required",
            forceLogout: true
        })
    }

    const student = await studentModel.findOne({
        cognito_sub: sub
    })

    if (!student) {
        return res.status(400).json({
            statusCode: 400,
            message: "No student data found"
        })
    }



    try {
        const existingCode = await RefferModel.findOne({
            userId: student?._id
        })

        
      


        if (existingCode) {

                  // Platform links
    const webLink = "https://skillorea.com/pricing";
    const iosLink = "https://apps.apple.com/in/app/skillorea/id6744912575";
    const androidLink = "https://play.google.com/store/apps/details?id=com.skill.orea&pli=1";

    // Platform-specific messages using student_name virtual
    const webMessage = `🌐 Join me on SkillOrea Web!\n\nI'm ${student.student_first_name} and I love this learning platform!\n\n🔗 Sign up here: ${webLink}\n\nUse my referral code: ${existingCode?.referralCode}`;

    const iosMessage = `📱 Get SkillOrea on iOS!\n\nHi! I'm ${student.student_first_name} and I recommend this amazing learning app.\n\n🍎 Download: ${iosLink}\n\nUse my code: ${existingCode?.referralCode} for bonus points!`;

    const androidMessage = `📱 Get SkillOrea on Android!\n\nHey! I'm ${student.student_first_name} and this app has helped me learn so much.\n\n🤖 Download: ${androidLink}\n\nUse my code: ${existingCode?.referralCode} for special bonuses!`;

    const combinedMessage = `📚 Join me on SkillOrea!\n\nI'm ${student.student_first_name} and I love this learning app!\n\n🔗 Web: ${webLink}\n📱 Mobile Apps:\n   iOS: ${iosLink}\n   Android: ${androidLink}\n\nUse my referral code: ${existingCode?.referralCode}`;

            return res.status(200).json({
                statusCode: 201,
                messgae: "Existing referral code sent",
                data: {
                    referralCode: existingCode.referralCode,
                    referral_link: webLink,
                    ios_app_link: iosLink,
                    android_app_link: androidLink,
                    share_messages: {
                        web: webMessage,
                        ios: iosMessage,
                        android: androidMessage,
                        combined: combinedMessage
                    },
                    points_awarded: 0
                }
            })
        }



        const referralCode = await generateReferralCode()

        const newReferral = new RefferModel({
            userId: student._id,
            referralCode: referralCode,
            obtainedRewardPoints: 25
        })

        await newReferral.save()
        const currentDate = moment().tz("Asia/Kolkata").format("YYYY-MM-DD");

        //  Give 25 points for code
        const currentIST = getCurrentIST();

        const today = currentIST.toISOString().split('T')[0];
        // Platform links
        const webLink = "https://skillorea.com/pricing";
        const iosLink = "https://apps.apple.com/in/app/skillorea/id6744912575";
        const androidLink = "https://play.google.com/store/apps/details?id=com.skill.orea&pli=1";

        // Platform-specific messages using student_name virtual
        const webMessage = `🌐 Join me on SkillOrea Web!\n\nI'm ${student.student_first_name} and I love this learning platform!\n\n🔗 Sign up here: ${webLink}\n\n Use my referral code: ${referralCode}`;

        const iosMessage = `📱 Get SkillOrea on iOS!\n\nHi! I'm ${student.student_first_name} and I recommend this amazing learning app.\n\n🍎 Download: ${iosLink}\n\nUse my code: ${referralCode} for bonus points!`;

        const androidMessage = `📱 Get SkillOrea on Android!\n\nHey! I'm ${student.student_first_name} and this app has helped me learn so much.\n\n🤖 Download: ${androidLink}\n\nUse my code: ${referralCode} for special bonuses!`;

        const combinedMessage = `📚 Join me on SkillOrea!\n\nI'm ${student.student_first_name} and I love this learning app!\n\n🔗 Web: ${webLink}\n📱 Mobile Apps:\n   iOS: ${iosLink}\n   Android: ${androidLink}\n\nUse my referral code: ${referralCode}`;

        const reward = await rewardPoints.findOneAndUpdate({
            studentId: student._id
        }, {
            $inc: { rewardPoints: 25 },
            $push: {
                otherActivities: {
                    activityName: "ReferralShare",
                    title: `Created first referral Link!`,
                    date: currentDate,
                    points: 25,
                    meta: {
                        webLink,
                        iosLink,
                        androidLink,
                    }
                },
                dailyPoints: {
                    $each: [{ timeKey: today, points: 25 }],
                    $slice: -30
                },
                monthlyPoints: {
                    $each: [{ timeKey: today.slice(0, 7), points: 25 }],
                    $slice: -12
                },
                yearlyPoints: {
                    $each: [{ timeKey: today.slice(0, 4), points: 25 }],
                    $slice: -5
                }
            },
            $set: { updatedAt: currentIST }
        }, {
            new: true, upsert: true
        })


      


        return res.status(200).json({
            statusCode: 201,
            message: "Refferal Points created",
            data: {
                referralCode: referralCode,
                referral_link: webLink,
                ios_app_link: iosLink,
                android_app_link: androidLink,
                share_messages: {
                    web: webMessage,
                    ios: iosMessage,
                    android: androidMessage,
                    combined: combinedMessage
                },
                points_awarded: 25
            }

        })
    } catch (error) {
        return res.status(500).json({
            statusCode: 500,
            message: "Something went wrong",
            error: process.env.NODE_ENV === "development" ? error.message : "Internal serer error"
        })
    }



}


export const verify_referral_code = async (req, res) => {
    try {
        const sub = req.user?.sub;
        if(!sub) {
            return res.status(401).json({
                statusCode: 401,
                message: "Cognito sub is required",
                forceLogout: true
            })
        }
        const { referralCode } = req.body;
        if(!referralCode) {
            return res.status(400).json({
                statusCode: 400,
                message: "Referral code is required"
            })
        }

        const referral = await RefferModel.findOne({ referralCode }).populate("userId", "cognito_sub student_first_name student_last_name");
        if (!referral || referral.userId?.cognito_sub === sub) {
            return res.status(404).json({
                statusCode: 404,
                message: "Invalid referral code"
            });
        }

        if(referral.referredUsers.length || referral.isReferred) {
            return res.status(400).json({
                statusCode: 400,
                message: "Referral code already used"
            });
        }

        return res.status(201).json({
            statusCode: 201,
            message: "Referral code is valid",
            data: {
                referralCode: referral.referralCode,
                referredBy : referral.userId?.student_first_name + " " + referral.userId?.student_last_name,
            }
        });


    } catch (error) {
        return res.status(500).json({
            statusCode: 500,
            message: "Something went wrong",
            error: process.env.NODE_ENV === "development" ? error.message : "Internal server error"
        });
    }
}