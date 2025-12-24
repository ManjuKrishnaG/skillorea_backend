import express from 'express';
import multer from "multer";
import {
  createRole,
  getRoles,
  editRoleName,
  deleteRole
} from '../../controllers/role_controller/rolesController.js';

const router = express.Router();
const upload = multer();

router.post('/create',upload.none(), createRole);
router.get('/all-role',upload.none(), getRoles);
router.post('/edit',upload.none(), editRoleName);
router.post('/delete',upload.none(),  deleteRole);


export default router;
