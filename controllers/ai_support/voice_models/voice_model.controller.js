import { voice_model } from "../../../models/ai_models/voice_models.js"
import { v4 as uuidv4 } from "uuid";
import path from "path";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import s3 from "../../../config/s3.js";
import ChatBotHistory from "../../../models/ai_models/chatBotHistoryModel.js";
import axios from "axios";
import { response } from "express";
import studentModel from "../../../models/student_models/studentModel.js";
import FormData from "form-data";
import sharp from "sharp";
import { subject_ai_model } from "../../../models/ai_models/subjectAiModel.js";

const AI_SERVICE_CONFIG = {
    baseURL: process.env.AI_REA_CHATBOT_URL,
    timeout: parseInt(process.env.AI_SERVICE_TIMEOUT) || 30000,
    retries: parseInt(process.env.AI_SERVICE_RETRIES) || 2,
};

const uploadImageToS3 = async (imageBuffer, originalName, mimetype = 'image/jpeg') => {
    try {
        const extension = originalName ? path.extname(originalName) : '.jpg';
        const uniqueFileName = `${uuidv4()}${extension}`
        const fileName = `aichat/${uniqueFileName}`

        // image optimize
        let processedBuffer = imageBuffer;
        // if (process.env.OPTIMIZE_IMAGES === 'true') {
        processedBuffer = await sharp(imageBuffer)
            .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
            .jpeg({ quality: 80 })
            .toBuffer();
        // }

        const params = {
            Bucket: process.env.S3_BUCKET_NAME,
            Key: fileName,
            Body: processedBuffer,
            contentType: mimetype
        }

        const command = new PutObjectCommand(params);
        await s3.send(command);

        // Return the S3 URL
        return `${uniqueFileName}`;
    } catch (error) {
        console.error('Error uploading image to S3:', error);
        throw new Error("Error uploading file to S3: " + error.message);
    }
}



export const createVoiceModel = async (req, res) => {
    const { model_name } = req.body

    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                statusCode: 400,
                message: 'No file uploaded'
            })
        }
        if (!model_name) {
            return res.status(400).json({
                statusCode: 400,
                status: 'error',
                message: 'All fields are required'
            })
        }

        const uniqueFilename = `${uuidv4()}${path.extname(req.file.originalname)}`;
        const params = {
            Bucket: process.env.S3_BUCKET_NAME,
            Key: `voice_model/${uniqueFilename}`,
            Body: req.file.buffer,
            ContentType: req.file.mimetype,
        };
        await s3.send(new PutObjectCommand(params));

        const formatName = (name) => {
            return name
                .trim()
                .split(/\s+/)
                .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
                .join(' ');
        };

        const formattedModelName = formatName(model_name);



        const existingModel = await voice_model.findOne({
            name: formattedModelName,
            imageUrl: uniqueFilename
        })

        if (existingModel) {
            return res.status(400).json({
                statusCode: 400,
                status: 'error',
                message: 'Model already exists'
            })
        }

        const newModel = new voice_model({
            name: formattedModelName,
            imageUrl: uniqueFilename
        })

        await newModel.save()
        res.status(200).json({
            statusCode: 201,
            status: 'success',
            message: 'Model created successfully',
            data: newModel
        })

    } catch (error) {
        return res.status(500).json({
            statusCode: 500,
            status: "Internal server error",
            message: error.message
        })
    }
}

export const getVoiceModel = async (req, res) => {
    try {
        const models = await voice_model.find()
        if (!models) {
            return res.status(404).json({
                statusCode: 404,
                status: 'error',
                message: 'Models not found'
            })
        }
        return res.status(200).json({
            statusCode: 201,
            status: 'success',
            message: 'Models fetched successfully',
            data: models
        })
    } catch (error) {
        return res.status(500).json({
            statusCode: 500,
            status: "Internal server error",
            message: error.message
        })
    }
}

// Create Subjects List

export const createSubjectList = async (req, res) => {
    const { subject_name, grade_name, board_name } = req.body

    try {

        if (!subject_name || !grade_name || !board_name) {
            return res.status(400).json({
                statusCode: 400,
                status: 'error',
                message: 'subject_name and grade_name, board_name is required'
            })
        }
        if (!Array.isArray(subject_name)) {
            return res.status(400).json({
                statusCode: 400,
                message: "subject_name must be an array"
            })
        }

        const updateResult = await subject_ai_model.findOneAndUpdate(
            { gradeName: grade_name, boardName: board_name },
            {
                $addToSet: {
                    subjectName: { $each: subject_name }
                }
            },
            { new: true, upsert: true }
        );


        if (!updateResult) {
            return res.status(400).json({
                statusCode: 400,
                message: "Update Failed",

            })
        }

        return res.status(200).json({
            statusCode: 201,
            status: 'success',
            message: 'Subject created successfully',
            data: updateResult
        })

    } catch (error) {
        return res.status(500).json({
            statusCode: 500,
            status: "Internal server error",
            message: error.message
        })
    }
}


export const getSubjectAi = async (req, res) => {
    try {
        const { board_name, grade_name } = req.body
        if (!grade_name || !board_name) return res.status(400).json({ statusCode: 400, message: "grade_name and boardName is required" })
        const subjects = await subject_ai_model.find({ boardName: board_name, gradeName: grade_name })
        if (!subjects) {
            return res.status(404).json({
                statusCode: 404,
                status: 'error',
                message: 'subjects not found'
            })
        }
        return res.status(200).json({
            statusCode: 201,
            status: 'success',
            message: 'subjects fetched successfully',
            data: subjects?.[0]
        })
    } catch (error) {
        return res.status(500).json({
            statusCode: 500,
            status: "Internal server error",
            message: error.message
        })
    }
}

export const transcribe_audio = async (req, res) => {
    try {
        const audio_file = req.file

        if (!audio_file) {
            return res.status(400).json({
                statusCode: 400,
                message: "Audio file is required",
            });
        }

        const formData = new FormData();
        formData.append("audio_file", audio_file.buffer, {
            filename: audio_file.originalname,
            contentType: audio_file.mimetype,
        });

        const response = await axios.post(
            `${AI_SERVICE_CONFIG.baseURL}/transcribe_audio`,
            formData,
            {
                headers: {
                    ...formData.getHeaders(),
                },
            }
        );

        const audioTranscribe = response.data;

        if (audioTranscribe?.error) {
            return res.status(500).json({
                statusCode: 500,
                message: "Transcription service error",
                error: audioTranscribe.error,
            });
        }

        return res.status(200).json({
            statusCode: 201,
            message: "Transcription successful",
            data: audioTranscribe,
        });

    } catch (error) {
        console.error("Transcription error:", error.message || error);

        return res.status(500).json({
            statusCode: 500,
            message: "Internal server error during transcription",
            error: error.response?.data || error.message || "Unknown error",
        });
    }
};

export const reaSubjectChatbot = async (req, res) => {
    const cognito_sub = req.user.sub;

    if (!cognito_sub) {
        return res.status(401).json({
            statusCode: 401,
            status: 'error',
            message: 'Not authorized',
            forceLogout: true
        });
    }
    const student = await studentModel.findOne({ cognito_sub: cognito_sub });
    if (!student) {
        return res.status(404).json({
            statusCode: 404,
            status: 'error',
            message: 'Student not found'
        });
    }
    const { session_id, output_language, board, className, subject } = req.body;
    const audioMessage = req.files?.audio?.[0];
    const imageMessages = req.files?.image || [];



    let textMessage = req.body.query_text

    try {

        // Updated validation logic
        if (!audioMessage && !textMessage) {
            return res.status(400).json({
                statusCode: 400,
                status: 'error',
                message: 'Audio message or text message is required'
            });
        }

        // Disallow audio + text combination
        if (audioMessage && textMessage) {
            return res.status(400).json({
                statusCode: 400,
                status: 'error',
                message: 'Audio and text cannot be sent together. Please use either audio + images or text + images'
            });
        }

        if (!session_id) {
            return res.status(400).json({
                statusCode: 400,
                status: 'error',
                message: 'Session ID and message are required'
            });
        }

        const fetchAiResponse = async (sessionId, board, className, subject, output_language) => {
            if (!sessionId || !board || !className || !subject || !output_language) {
                throw new Error('All parameters are required');
            }

            const formData = new FormData();

            // Append all required fields
            formData.append('session_id', sessionId);
            formData.append('board', board);
            formData.append('class_name', className);
            formData.append('subject', subject);
            formData.append('output_language', output_language);

            // Append multiple images
            if (imageMessages && imageMessages.length > 0) {
                imageMessages.forEach((image, index) => {
                    formData.append("images", image.buffer, {
                        filename: image.originalname,
                        contentType: image.mimetype
                    });
                });
            }

            if (audioMessage) {
                formData.append('audio_file', audioMessage.buffer, {
                    filename: audioMessage.originalname,
                    contentType: audioMessage.mimetype
                });
            } else if (textMessage) {
                formData.append('query_text', textMessage);
            }

            try {
                const response = await axios.post(`${AI_SERVICE_CONFIG.baseURL}/query_academic_assistant`, formData, {
                    headers: {
                        'Content-Type': 'multipart/form-data',
                        ...formData.getHeaders()
                    }
                });
                return response.data;
            } catch (error) {
                throw error;
            }
        };

        const aiMessage = await fetchAiResponse(session_id, board, className, subject, output_language);

        if (!aiMessage) {
            let retryCount = AI_SERVICE_CONFIG.retries
            if (retryCount > 3) {
                return res.status(423).json({
                    statusCode: "423",
                    message: "Server busy, Please try again later",
                })
            }
            await fetchAiResponse(session_id, board, className, subject, output_language)
            retryCount++
        }

        // Save to bucket
        let bucketUrls = [];

        if (imageMessages && imageMessages.length > 0) {
            const uploadPromises = imageMessages.map((image, index) =>
                uploadImageToS3(image.buffer, image.originalname).catch(error => {
                    console.error(`Failed to upload image for question ${questionId || index}:`, error);
                    return null;
                })
            );

            bucketUrls = await Promise.all(uploadPromises);
            bucketUrls = bucketUrls.filter(Boolean); // remove nulls if any upload failed
        }

        // Database operations
        const existing = await ChatBotHistory.findOne({
            userId: student._id,
            sessionId: session_id
        });

        const isFirstTime = !existing;
        const isThirdUserMessage = existing?.chatCount === 2;

        let contextTitle;
        if (isFirstTime) {
            contextTitle = aiMessage?.session_title || "New Chat";
        } else if (isThirdUserMessage && aiMessage?.session_title) {
            contextTitle = aiMessage?.session_title;
        } else {
            contextTitle = existing?.contextTitle || subject;
        }


        const updateFields = {
            contextTitle,
            metaData: {
                model: "Gemini",
                outputLanguage: output_language,
                subject : subject
            },
            $push: {
                chat: {
                    $each: [
                        { role: "user", message: aiMessage.user_text, imageUrls: bucketUrls, timestamp: new Date() },
                        { role: "assistant", message: aiMessage.response_text, audio_base64 : aiMessage.audio_content_base64, timestamp: new Date() },
                    ],
                },
            },
            $inc: { chatCount: 1 },

        }

        if (isFirstTime) {
            updateFields.sessionTimestamp = new Date().toISOString();
        }

        const updateResponse = await ChatBotHistory.findOneAndUpdate(
            {
                userId: student._id,
                sessionId: session_id,
            },
            updateFields,
            { new: true, upsert: true }
        );

        if (!updateResponse) {
            return res.status(400).json({
                statusCode: 400,
                message: "Failed to upload messages"
            })
        }



        return res.status(201).json({
            statusCode: 201,
            data: aiMessage
        })


    } catch (error) {
        return res.status(500).json({
            statusCode: 500,
            status: "Internal server error",
            message: error.message
        });
    }


}

export const get_all_chat_history = async (req, res) => {
    const cognito_sub = req.user.sub;

    if (!cognito_sub) {
        return res.status(401).json({
            statusCode: 401,
            status: 'error',
            message: 'Not authorized',
            forceLogout: true
        });
    }
    const student = await studentModel.findOne({ cognito_sub: cognito_sub });
    if (!student) {
        return res.status(404).json({
            statusCode: 404,
            status: 'error',
            message: 'Student not found'
        });
    }

    // History 

    try {
        const chats = await ChatBotHistory.find({ userId: student?._id }).sort({ sessionTimestamp: -1 })
        if (!chats.length) {
            return res.status(400).json({
                statusCode: 400,
                message: "No search History Found"
            })
        }
        const totalChats = chats.length

        return res.status(200).json({
            statusCode: 201,
            data: {
                chats: chats,
                numberOfChats: totalChats
            }
        })
    } catch (error) {
        return res.status(500).json({
            statusCode: 500,
            message: "Internal Server Error",
            error: process.env.NODE_ENV === "development" ? error.message || null : null
        })
    }

}

export const get_specific_chat = async (req, res) => {
    const cognito_sub = req.user.sub;

    if (!cognito_sub) {
        return res.status(401).json({
            statusCode: 401,
            status: 'error',
            message: 'Not authorized',
            forceLogout: true
        });
    }
    const student = await studentModel.findOne({ cognito_sub: cognito_sub });
    if (!student) {
        return res.status(404).json({
            statusCode: 404,
            status: 'error',
            message: 'Student not found'
        });
    }

    const { sessionId } = req.body
    if (!sessionId) {
        return res.status(400).json({
            statusCode: 400,
            message: "Session Id is required"
        })
    }

    try {
        const data = await ChatBotHistory.findOne({
            userId: student._id,
            sessionId: sessionId
        })

        if (!data) {
            return res.status(400).json({
                statusCode: 400,
                message: "No chat history is found!"
            })
        }

        return res.status(200).json({
            statusCode: 201,
            message: `Chat history for ${sessionId} fetched!`,
            chat: data
        })
    } catch (error) {
        return res.status(500).json({
            statusCode: 500,
            error: error.message
        })
    }

}


export const delete_specific_chat = async (req, res) => {
    const cognito_sub = req.user?.sub;

    if (!cognito_sub) {
        return res.status(401).json({
            statusCode: 401,
            status: 'error',
            message: 'Not authorized',
            forceLogout: true
        });
    }

    try {
        const student = await studentModel.findOne({ cognito_sub });
        if (!student) {
            return res.status(404).json({
                statusCode: 404,
                status: 'error',
                message: 'Student not found'
            });
        }

        const { sessionId } = req.body;
        if (!sessionId) {
            return res.status(400).json({
                statusCode: 400,
                status: 'error',
                message: "Session ID is required"
            });
        }

        const data = await ChatBotHistory.findOneAndDelete({
            userId: student._id,
            sessionId
        });

        if (!data) {
            return res.status(404).json({
                statusCode: 404,
                status: 'error',
                message: "No chat history found for the given session ID"
            });
        }

        return res.status(200).json({
            statusCode: 201,
            status: 'success',
            message: `Chat history for session '${sessionId}' deleted successfully.`,
            chat: data
        });

    } catch (error) {
        return res.status(500).json({
            statusCode: 500,
            status: 'error',
            message: 'Internal server error',
            error: error.message
        });
    }
};


export const delete_all_chat = async (req, res) => {
    const cognito_sub = req.user?.sub;

    if (!cognito_sub) {
        return res.status(401).json({
            statusCode: 401,
            status: 'error',
            message: 'Not authorized',
            forceLogout: true
        });
    }

    try {
        const student = await studentModel.findOne({ cognito_sub });
        if (!student) {
            return res.status(404).json({
                statusCode: 404,
                status: 'error',
                message: 'Student not found'
            });
        }

        const deletedChats = await ChatBotHistory.deleteMany({ userId: student._id });

        if (deletedChats.deletedCount === 0) {
            return res.status(400).json({
                statusCode: 400,
                message: "No chat history found"
            });
        }

        return res.status(200).json({
            statusCode: 201,
            data: {
                deletedCount: deletedChats.deletedCount,
                message: "Chat history deleted successfully"
            }
        });

    } catch (error) {
        return res.status(500).json({
            statusCode: 500,
            message: "Internal Server Error",
            error: process.env.NODE_ENV === "development" ? error.message || null : null
        });
    }
};
