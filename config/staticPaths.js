
import dotenv from "dotenv";

dotenv.config({ path: "./env/.env.example" });

export const BASE_URL = process.env.REACT_APP_BASE_URL;

export const profile = {
  path: `${BASE_URL}/profile/`,
};

export const default_profile_pic = {
  path: `${BASE_URL}/defaultprofilepictures/`,
};

export const subject_img = {
  path: `${BASE_URL}/subjects/`,
};

export const subject_syllbus_pdf = {
  path: `${BASE_URL}/uploadsyllabus/`,
};

export const question_answerFiles = {
  path: `${BASE_URL}/subjectquestionanswer/`,
};
export const career_growth_yoga = {
  path: `${BASE_URL}/studysmartdocuments/careergrowth/yoga/`,
};
export const career_growth_governmentexams = {
  path: `${BASE_URL}/studysmartdocuments/careergrowth/government-exams/`,
};
export const vendor_club_category_image = {
  path: `${BASE_URL}/studysmartdocuments/superadmin-vendorclub-categoryimage/`,
};
export const vendor_club_sub_category_image = {
  path: `${BASE_URL}/studysmartdocuments/superadmin-vendorclub-subcategoryimage/`,
};
export const doctorSpeciality = {
  path: `${BASE_URL}/studysmartdocuments/oncall/superadmin-doctor-specialityicons/`,
};
export const doctorRegistration = {
  path: `${BASE_URL}/studysmartdocuments/superadmin-doctor-profile/`,
};





