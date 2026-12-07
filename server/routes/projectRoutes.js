import { Router } from 'express';
import { getProjects, createProject, updateProject, deleteProject } from '../controllers/projectController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect);
router.route('/').get(getProjects).post(createProject);
router.route('/:id').patch(updateProject).delete(deleteProject);

export default router;
