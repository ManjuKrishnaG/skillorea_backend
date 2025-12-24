import { TranslationServiceClient } from "@google-cloud/translate";
// import { dashboard } from "../../studenttextvalues/Dashboard/DasboardText.js";
import Student from "../../models/student_models/studentModel.js";
import jwt from 'jsonwebtoken';
import jwkToPem from 'jwk-to-pem';
import axios from "axios";
import { studentCognito_signing_url } from "../../config/Cognito/student.js";
import redis from "./redisClient.js";
import crypto from "crypto";
 
const credentials = JSON.parse(
  Buffer.from(process.env.GOOGLE_SERVICE_ACCOUNT_KEY_BASE64, "base64").toString("utf8")
);
 
  // Create a TranslationServiceClient instance with explicit authentication
  const translationClient = new TranslationServiceClient({ credentials });



export const translateTextController = async (req, res) => {
  try {
    const token = req.cookies.auth_token || req.headers.authorization?.split(' ')[1];
    const decoded = jwt.decode(token, { complete: true });

    if (!decoded || !decoded.header || !decoded.header.kid) {
      return res.status(401).json({ message: 'Invalid token format' });
    }

    const result = await axios.get(`${studentCognito_signing_url}/.well-known/jwks.json`);
    const keys = result.data?.keys;
    const key = keys.find(k => k.kid === decoded.header.kid);

    if (!key) {
      return res.status(401).json({
        message: 'Invalid token signature',
        forceLogout: true,
        statusCode: 401
      });
    }

    const pem = jwkToPem(key);
    const verified = jwt.verify(token, pem, {
      algorithms: ['RS256'],
      issuer: `${studentCognito_signing_url}`,
      maxAge: '24h'
    });


    const userId = verified.sub;
    const student = await Student.findOne({ cognito_sub: userId });

    if (!student) {
      return res.status(404).json({ error: "Student not found" });
    }

    const { langCode, langName, translationArray } = req.body;

    if (!langCode || !Array.isArray(translationArray) || translationArray.length === 0) {
      return res.status(400).json({
        message: "Missing or invalid input",
        langCode,
        langName,
        translations: [],
      });
    }

    if (langCode === "en") {
      try {
        student.langName = "English";
        student.langCode = "en";
        await student.save();


        return res.status(201).json({
          status: "success",
          statusCode: 201,
          langCode,
          langName: "English",
          translations: translationArray,
        });
      } catch (error) {
        console.log("Error saving student language preference:", error.message);
        return res.status(500).json({
          status: "error",
          statusCode: 500,
          message: error.message,
        });
      }
    }


    // 🔐 Normalize translationArray (sort by original text for consistent hash)
    const sortedTranslationArray = [...translationArray].sort((a, b) =>
      (a.original || "").localeCompare(b.original || "")
    );

    const hash = crypto.createHash("md5").update(JSON.stringify(translationArray)).digest("hex");
    const cacheKey = `translation:${langCode}:${hash}`;


    let cachedTranslation = null;
    try {
      cachedTranslation = await redis.get(cacheKey);
    } catch (err) {
      console.error("❌ Redis GET error:", err.message);
    }

    if (cachedTranslation) {
      try {
        student.langName = langName;
        student.langCode = langCode;
        await student.save();
      } catch (err) {
        console.error("❌ Failed to update student language (cache):", err.message);
      }

      return res.status(200).json({
        status: "cached",
        statusCode: 200,
        langCode,
        langName,
        translations: JSON.parse(cachedTranslation),
      });
    }

    const textsToTranslate = sortedTranslationArray
      .map(item => (item.original || "").trim())
      .filter(text => text !== "");

    if (textsToTranslate.length === 0) {
      return res.status(400).json({
        message: "No valid text provided for translation.",
        langCode,
        langName,
        translations: [],
      });
    }

    const request = {
      parent: `projects/${process.env.projectId}/locations/${process.env.location}`,
      contents: textsToTranslate,
      mimeType: "text/plain",
      sourceLanguageCode: "en",
      targetLanguageCode: langCode,
    };

    const [response] = await translationClient.translateText(request);
    const translatedTexts = response.translations.map(t => t.translatedText);

    const translatedArray = sortedTranslationArray.map(item => {
      const originalText = (item.original || "").trim();
      return {
        original: item.original,
        translated: originalText === "" ? "" : (translatedTexts.shift() || item.original),
      };
    });

    try {
      await redis.set(cacheKey, JSON.stringify(translatedArray), "EX", 7 * 24 * 60 * 60);
    } catch (err) {
      console.error("❌ Redis SET error:", err.message);
    }

    try {
      student.langName = langName;
      student.langCode = langCode;
      await student.save();
    } catch (err) {
      console.error("❌ Failed to update student language (Google):", err.message);
    }


    return res.status(201).json({
      status: "success",
      statusCode: 201,
      langCode,
      langName,
      translations: translatedArray,
    });

  } catch (error) {
    console.error("🔥 Translation error:", error);
    return res.status(500).json({
      statusCode: 500,
      message: "Translation error",
      error: error.message,
    });
  }
};