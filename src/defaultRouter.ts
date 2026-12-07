import express from 'express'
const router = express.Router()

import TtsRouter from './modules/tts/ttsRouter.ts'
import UserRouter from './modules/users/userRouter.ts'
import NoteRouter from './modules/notes/noteRouter.ts'
import ProtocolRouter from './modules/protocols/protocolRouter.ts'
import DrugRouter from './modules/drugs/drugRouter.ts'
import CommunityRouter from './modules/community/communityRouter.ts'
import ProfileRouter from './modules/profiles/profileRouter.ts'
import AddressRouter from './modules/addresses/addressRouter.ts'
import UploadRouter from './modules/uploads/uploadRouter.ts'
import PlanRouter from './modules/plans/planRouter.ts'
import SyncRouter from './modules/sync/syncRouter.ts'
import LidRouter from './modules/lids/lidRouter.ts'
import ClientRouter from './modules/clients/clientRouter.ts'
import StripeRouter from './modules/stripe/stripeRouter.ts'
import EmailRouter from './modules/emails/emailRouter.ts'
import MedicalRecordRouter from './modules/medical-records/medicalRecordRouter.ts'
import FinanceRouter from './modules/finance/financeRouter.ts'
import AdminUserRouter from './modules/admin-users/adminUserRouter.ts'
import ReportRouter from './modules/reports/reportRouter.ts'

router.use('/tts', TtsRouter)
router.use('/user', UserRouter)
router.use('/notes', NoteRouter)
router.use('/protocols', ProtocolRouter)
router.use('/drugs', DrugRouter)
router.use('/community', CommunityRouter)
router.use('/profiles', ProfileRouter)
router.use('/addresses', AddressRouter)
router.use('/uploads', UploadRouter)
router.use('/plans', PlanRouter)
router.use('/sync', SyncRouter)
router.use('/lids', LidRouter)
router.use('/clients', ClientRouter)
router.use('/stripe', StripeRouter)
router.use('/emails', EmailRouter)
router.use('/medical-records', MedicalRecordRouter)
router.use('/finance', FinanceRouter)
router.use('/admin/users', AdminUserRouter)
router.use('/reports', ReportRouter)

//TESTE
import TesteRouter from "./modules/testes/testeRouter.ts"

router.use("/teste", TesteRouter)

export default router
