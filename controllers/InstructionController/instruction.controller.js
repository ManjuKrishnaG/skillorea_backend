import path from "path";
import s3 from "../../config/s3.js";
import { v4 as uuidv4 } from 'uuid';
import sharp from "sharp";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import InstructionVoiceModel from "../../models/instruction_models/instructionVoice.model.js";
import studentModel from "../../models/student_models/studentModel.js";

export const uploadFileToS3 = async (
    buffer,
    originalName,
    mimetype = "audio/mpeg",
    folder = "voiceInstruction"
) => {
    try {
        const extension = originalName ? path.extname(originalName) : ".mp3";
        const uniqueFilename = `${uuidv4()}${extension}`;
        const fileName = `${folder}/${uniqueFilename}`;

        const params = {
            Bucket: process.env.S3_BUCKET_NAME,
            Key: fileName,
            Body: buffer,
            ContentType: mimetype,
        };

        const command = new PutObjectCommand(params);
        await s3.send(command);

        return `${uniqueFilename}`;
    } catch (error) {
        console.error("Error uploading audio to S3:", error);
        throw new Error("Error uploading audio to S3: " + error.message);
    }
};


export const addInstructionForAudio = async (req, res) => {
    try {
        const { title, texts } = req.body
        const files = req.files

        if (!title || !texts) {
            return res.status(400).json({
                statusCode: 400,
                message: "Both title and texts is required"
            })
        }

        const textArray = typeof texts === "string" ? JSON.parse(texts) : texts;

        if (textArray.length !== files.length) {
            return res.status(400).json({
                statusCode: 400,
                message: "Number of texts and audio files must match"
            });
        }

        // Upload to s3

        const uploadPromises = files.map((file, i) =>
            uploadFileToS3(file.buffer, file.originalname, file.mimetype, "voiceInstruction")
                .then(url => ({
                    text: textArray[i],
                    audioUrl: url,
                }))
        );

        const finalContext = await Promise.all(uploadPromises)

        const newInstruction = await InstructionVoiceModel.create({
            title,
            content: finalContext,
        });

        return res.status(201).json({
            statusCode: 201,
            message: "Instruction created successfully",
            data: newInstruction,
        });
    } catch (error) {
        console.error("Error in addInstructionForAudio:", error);
        return res.status(500).json({
            statusCode: 500,
            message: "Internal server error",
            error: error.message,
        });
    }
};

export const getInstructions = async (req, res) => {
    try {
        const { instructionName } = req.query

        if(!instructionName){
            return res.status(400).json({
                statusCode : 400,
                message : "Instruction Name is required"
            })
        }
        const instructions = await InstructionVoiceModel.findOne({
            title : instructionName
        })

        if(!instructions){
            return res.status(400).json({
                statusCode : 400,
                message : "No instruction data avalibale"
            })
        }

        return res.status(201).json({
            statusCode : 201,
            message : "Instructions fetched for test",
            data : instructions
        })
    } catch (error) {
           return res.status(500).json({
                statusCode : 500,
                message : "Internal server error",
                error : process.env.NODE_ENV === "development" ? error.message : ""
            })
    }
}


export const getInstructionForSdTest = async (req, res) => {
    try {
        const instructions = await InstructionVoiceModel.findOne({
            title : "sdTest"
        })

        if(!instructions){
            return res.status(400).json({
                statusCode : 400,
                message : "No instruction data avalibale"
            })
        }

        return res.status(201).json({
            statusCode : 201,
            message : "Instructions fetched for test",
            data : instructions
        })
    } catch (error) {
           return res.status(500).json({
                statusCode : 500,
                message : "Internal server error",
                error : process.env.NODE_ENV === "development" ? error.message : ""
            })
    }
}
export const getInstructionForYogaTest = async (req, res) => {
    try {
        const instructions = await InstructionVoiceModel.findOne({
            title : "yogaTest"
        })

        if(!instructions){
            return res.status(400).json({
                statusCode : 400,
                message : "No instruction data avalibale"
            })
        }

        return res.status(201).json({
            statusCode : 201,
            message : "Instructions fetched for test",
            data : instructions
        })
    } catch (error) {
           return res.status(500).json({
                statusCode : 500,
                message : "Internal server error",
                error : process.env.NODE_ENV === "development" ? error.message : ""
            })
    }
}


export const getInstructionForReaChat = async (req, res) => {
    try {
        const instructions = await InstructionVoiceModel.findOne({
            title : "reaChat"
        })

        if(!instructions){
            return res.status(400).json({
                statusCode : 400,
                message : "No instruction data avalibale"
            })
        }

        return res.status(201).json({
            statusCode : 201,
            message : "Instructions fetched for test",
            data : instructions
        })
    } catch (error) {
           return res.status(500).json({
                statusCode : 500,
                message : "Internal server error",
                error : process.env.NODE_ENV === "development" ? error.message : ""
            })
    }
}

export const getInstructionForTest = async (req, res) => {
    try {
        const instructions = await InstructionVoiceModel.findOne({
            title : "test"
        })

        if(!instructions){
            return res.status(400).json({
                statusCode : 400,
                message : "No instruction data avalibale"
            })
        }

        return res.status(201).json({
            statusCode : 201,
            message : "Instructions fetched for test",
            data : instructions
        })
    } catch (error) {
           return res.status(500).json({
                statusCode : 500,
                message : "Internal server error",
                error : process.env.NODE_ENV === "development" ? error.message : ""
            })
    }
}



export const updateInstructionListened = async (req, res) => {
    try {
        const cognito_sub = req.user?.sub;
        if (!cognito_sub) {
            return res.status(400).json({
                statusCode: 400,
                message: "cognito_sub not found",
            });
        }

        const { instructionName } = req.body

        if (!instructionName) return res.status(400).json({ statusCode: 400, message: "Instruction Name is required" })

        const updatedStudent = await studentModel.findOneAndUpdate({
            cognito_sub: cognito_sub, "instructions.name": instructionName
        }, {
            $set: {
                "instructions.$.listened": true
            }
        }, {
            new: true, projection : { password : 0 }
        })


        if (!updatedStudent) {
            return res.status(404).json({
                statusCode: 404,
                message: "Instructions not found",
            });
        }

        return res.status(201).json({
            statusCode: 201,
            message: "Instruction updated successfully",
            // data: updatedStudent,
        });

    } catch (error) {
        console.error("Error updating instruction:", error);
        return res.status(500).json({
            statusCode: 500,
            message: "Internal server error",
        });

    }
}