import express from 'express'
import authRouter from './authRouter.ts'
import workspaceRouter from './workspaceRouter.ts'
import instagramRouter from './instagramRouter.ts'
import contactsRouter from './contactsRouter.ts'
import conversationsRouter from './conversationsRouter.ts'
import flowsRouter from './flowsRouter.ts'
import internalRouter from './internalRouter.ts'
import analyticsRouter from './analyticsRouter.ts'
import taxonomyRouter from './taxonomyRouter.ts'

const router = express.Router()

router.get('/health', (_req, res) => {
  return res.status(200).json({ success: true, data: { service: 'directflow', status: 'ok', at: new Date().toISOString() } })
})

router.use('/auth', authRouter)
router.use('/workspaces', workspaceRouter)
router.use('/instagram', instagramRouter)
router.use('/contacts', contactsRouter)
router.use('/conversations', conversationsRouter)
router.use('/flows', flowsRouter)
router.use('/analytics', analyticsRouter)
router.use('/internal', internalRouter)
router.use(taxonomyRouter)

export default router
