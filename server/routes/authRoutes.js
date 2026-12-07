import { Router } from 'express';
import { register, login, getMe, updateMe, changePassword, deleteMe } from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.route('/me').get(protect, getMe).patch(protect, updateMe).delete(protect, deleteMe);
router.patch('/password', protect, changePassword);

export default router;
