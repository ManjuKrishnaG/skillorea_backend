import express from 'express';
import { createSubjectList, createVoiceModel, delete_all_chat, delete_specific_chat, get_all_chat_history, get_specific_chat, getSubjectAi, getVoiceModel, reaSubjectChatbot, transcribe_audio } from '../../controllers/ai_support/voice_models/voice_model.controller.js';
import multer from 'multer';
import { upload } from '../../middleware/uploadMiddleware.js';
import { verifyToken } from '../../middleware/authMiddleware.js';

const uploadField = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (
            file.mimetype.startsWith('audio/') || 
            file.mimetype.startsWith('image/')
        ) {
            cb(null, true);
        } else {
            cb(new Error('Only audio and image files are allowed'), false);
        }
    }
});

const uploadSingleAudio = multer({
    storage : multer.memoryStorage(),
    limits : { fileSize : 10 * 1024 * 1024},
 fileFilter : (req, file, cb) => {
    if(file.mimetype.startsWith("audio/")){
        cb(null, true)
    } else {
            cb(new Error('Only audio files are allowed'), false);
        }
 }
})

const router = express.Router();

router.post("/create-subject-list-ai", upload.none(), createSubjectList)
router.post("/getSubjectAi", upload.none(), getSubjectAi)
router.post("/create-voiceModel", upload.single("voice_model_image"),createVoiceModel)
router.get("/get-voiceModel", upload.none(), getVoiceModel)
router.post("/transcribe-audio", uploadSingleAudio.single("audio_file"), transcribe_audio)
router.post("/rea-subject", verifyToken, uploadField.fields([{name : "image", maxCount : 2}, {name : "audio", maxCount : 1 }]), reaSubjectChatbot);






// History
router.get("/get_all_chat_history", verifyToken, get_all_chat_history)
router.post("/get_specific_chat", verifyToken, upload.none(), get_specific_chat)
router.post("/delete_specific_chat", verifyToken,upload.none(), delete_specific_chat)
router.delete("/delete_all_chat", verifyToken, delete_all_chat)

export default router