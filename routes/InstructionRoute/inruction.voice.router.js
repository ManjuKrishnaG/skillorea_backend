import express from "express"
import { upload } from "../../middleware/uploadMiddleware.js"
import { addInstructionForAudio, getInstructionForReaChat, getInstructionForSdTest, getInstructionForTest, getInstructionForYogaTest, getInstructions, updateInstructionListened } from "../../controllers/InstructionController/instruction.controller.js"
import { verifyToken } from "../../middleware/authMiddleware.js"

const router = express.Router()

router.post("/create", upload.array("audio", 9), addInstructionForAudio)



router.get("/getInstructions", getInstructions)


router.get("/test", getInstructionForTest)
router.get("/sdTest", getInstructionForSdTest)

router.get("/yogaTest", getInstructionForYogaTest)

router.get("/reaChat", getInstructionForReaChat)


router.post("/user/update", upload.none(), verifyToken,updateInstructionListened)




export default router