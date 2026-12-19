import express from 'express'
import GoalController from './goalController.ts'
import { authMiddleware } from '../../middleware/auth.middleware.ts'
import { requirePlanResource } from '../plans/planAccessService.ts'
import { asyncHandler } from '../../helpers/http.ts'

const router = express.Router()

router.use(authMiddleware)
router.use(requirePlanResource('goals'))

router.get('/', asyncHandler(GoalController.list))
router.post('/', asyncHandler(GoalController.create))
router.put('/:goalId', asyncHandler(GoalController.update))
router.delete('/:goalId', asyncHandler(GoalController.remove))
router.get('/:goalId/contributions', asyncHandler(GoalController.listContributions))
router.post('/:goalId/contributions', asyncHandler(GoalController.addContribution))
router.post('/:goalId/share', asyncHandler(GoalController.share))
router.delete('/:goalId/share', asyncHandler(GoalController.unshare))

export default router
