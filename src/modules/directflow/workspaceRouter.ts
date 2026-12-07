import express from 'express'
import { authMiddleware } from '../../middleware/auth.middleware.ts'
import { requireDfWorkspace } from './workspaceMiddleware.ts'
import tb_workspaces from './schemas/tb_workspaces.ts'
import tb_workspaceMembers from './schemas/tb_workspaceMembers.ts'
import tb_instagramAccounts from './schemas/tb_instagramAccounts.ts'
import tb_contacts from './schemas/tb_contacts.ts'
import tb_conversations from './schemas/tb_conversations.ts'

const router = express.Router()
router.use(authMiddleware, requireDfWorkspace)

router.get('/current', async (req, res) => {
  const workspaceId = req.df!.workspaceId
  const [workspace, members, accounts, contacts, conversations] = await Promise.all([
    tb_workspaces.findOne({ workspaceId, deletedAt: null }).lean(),
    tb_workspaceMembers.countDocuments({ workspaceId, status: 'active' }),
    tb_instagramAccounts.countDocuments({ workspaceId, status: 'connected', deletedAt: null }),
    tb_contacts.countDocuments({ workspaceId, deletedAt: null }),
    tb_conversations.countDocuments({ workspaceId }),
  ])

  if (!workspace) {
    return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Workspace não encontrado.' } })
  }

  return res.status(200).json({
    success: true,
    data: {
      workspace: {
        workspaceId: workspace.workspaceId,
        name: workspace.name,
        slug: workspace.slug,
        planKey: workspace.planKey,
        timezone: workspace.timezone,
        status: workspace.status,
        trialEndsAt: workspace.trialEndsAt,
      },
      role: req.df!.role,
      usage: { members, accounts, contacts, conversations },
    },
  })
})

router.patch('/current', async (req, res) => {
  if (!['owner', 'admin'].includes(req.df!.role)) {
    return res.status(403).json({ success: false, error: { code: 'ROLE_REQUIRED', message: 'Sem permissão.' } })
  }
  const allowed = ['name', 'timezone', 'optOutKeywords', 'quietHours', 'onboarding']
  const patch: Record<string, unknown> = {}
  for (const key of allowed) {
    if (key in (req.body ?? {})) patch[key] = req.body[key]
  }
  const workspace = await tb_workspaces.findOneAndUpdate(
    { workspaceId: req.df!.workspaceId, deletedAt: null },
    { $set: patch },
    { new: true },
  ).lean()
  return res.status(200).json({ success: true, data: workspace })
})

export default router
