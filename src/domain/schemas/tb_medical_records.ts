import { Schema } from 'mongoose'
import mongoose from '../../providers/mongoose.ts'
import { v4 as uuidv4 } from 'uuid'

const VitalSignsSchema = new Schema({
  heartRate: { type: Number, required: false, default: null },
  respiratoryRate: { type: Number, required: false, default: null },
  temperature: { type: Number, required: false, default: null },
  bloodPressure: {
    type: {
      systolic: { type: Number, required: false, default: null },
      diastolic: { type: Number, required: false, default: null },
    },
    required: false,
    default: null,
  },
  oxygenSaturation: { type: Number, required: false, default: null },
  weight: { type: Number, required: false, default: null },
  bodyConditionScore: { type: Number, required: false, default: null },
  mucosaColor: { type: String, required: false, default: null },
  capillaryRefillTime: { type: Number, required: false, default: null },
}, { _id: false })

const PhysicalExamSchema = new Schema({
  generalAppearance: { type: String, required: false, default: null },
  skin: { type: String, required: false, default: null },
  lymphNodes: { type: String, required: false, default: null },
  head: { type: String, required: false, default: null },
  eyes: { type: String, required: false, default: null },
  ears: { type: String, required: false, default: null },
  nose: { type: String, required: false, default: null },
  mouth: { type: String, required: false, default: null },
  neck: { type: String, required: false, default: null },
  thorax: { type: String, required: false, default: null },
  abdomen: { type: String, required: false, default: null },
  spine: { type: String, required: false, default: null },
  limbs: { type: String, required: false, default: null },
  neurological: { type: String, required: false, default: null },
  musculoskeletal: { type: String, required: false, default: null },
  urogenital: { type: String, required: false, default: null },
  rectal: { type: String, required: false, default: null },
}, { _id: false })

const SubjectiveSchema = new Schema({
  chiefComplaint: { type: String, required: false, default: null },
  historyOfIllness: { type: String, required: false, default: null },
  symptoms: { type: [String], required: false, default: null },
  symptomOnset: { type: String, required: false, default: null },
  painScale: { type: Number, required: false, default: null },
  previousTreatments: { type: String, required: false, default: null },
  allergies: { type: String, required: false, default: null },
  currentMedications: { type: String, required: false, default: null },
  familyHistory: { type: String, required: false, default: null },
  lifestyleHistory: { type: String, required: false, default: null },
}, { _id: false })

const AssessmentSchema = new Schema({
  diagnosis: { type: String, required: false, default: null },
  differentialDiagnoses: { type: [String], required: false, default: null },
  icdCode: { type: String, required: false, default: null },
  severity: { type: String, required: false, default: null, enum: ['mild', 'moderate', 'severe', 'critical'] },
  prognosis: { type: String, required: false, default: null },
  clinicalNotes: { type: String, required: false, default: null },
}, { _id: false })

const PrescriptionSchema = new Schema({
  drugName: { type: String, required: false, default: null },
  genericName: { type: String, required: false, default: null },
  dosage: { type: String, required: false, default: null },
  frequency: { type: String, required: false, default: null },
  route: { type: String, required: false, default: null },
  duration: { type: String, required: false, default: null },
  instructions: { type: String, required: false, default: null },
  quantity: { type: String, required: false, default: null },
}, { _id: false })

const ProcedureSchema = new Schema({
  procedureName: { type: String, required: false, default: null },
  description: { type: String, required: false, default: null },
  date: { type: Date, required: false, default: null },
  cost: { type: Number, required: false, default: null },
}, { _id: false })

const SurgerySchema = new Schema({
  surgeryName: { type: String, required: false, default: null },
  description: { type: String, required: false, default: null },
  date: { type: Date, required: false, default: null },
  surgeon: { type: String, required: false, default: null },
  anesthesia: { type: String, required: false, default: null },
  complications: { type: String, required: false, default: null },
}, { _id: false })

const VaccineSchema = new Schema({
  vaccineName: { type: String, required: false, default: null },
  dateApplied: { type: Date, required: false, default: null },
  nextDueDate: { type: Date, required: false, default: null },
  batch: { type: String, required: false, default: null },
  manufacturer: { type: String, required: false, default: null },
}, { _id: false })

const LabOrderSchema = new Schema({
  examType: { type: String, required: false, default: null },
  urgency: { type: String, required: false, default: 'routine', enum: ['routine', 'urgent'] },
  instructions: { type: String, required: false, default: null },
  dateOrdered: { type: Date, required: false, default: null },
}, { _id: false })

const ReferralSchema = new Schema({
  specialty: { type: String, required: false, default: null },
  reason: { type: String, required: false, default: null },
  professional: { type: String, required: false, default: null },
}, { _id: false })

const PlanSchema = new Schema({
  treatmentPlan: { type: String, required: false, default: null },
  prescriptions: { type: [PrescriptionSchema], required: false, default: [] },
  procedures: { type: [ProcedureSchema], required: false, default: [] },
  surgeries: { type: [SurgerySchema], required: false, default: [] },
  vaccines: { type: [VaccineSchema], required: false, default: [] },
  labOrders: { type: [LabOrderSchema], required: false, default: [] },
  referrals: { type: [ReferralSchema], required: false, default: [] },
  returnDate: { type: Date, required: false, default: null },
  returnInstructions: { type: String, required: false, default: null },
  restrictions: { type: String, required: false, default: null },
  additionalNotes: { type: String, required: false, default: null },
}, { _id: false })

const ObjectiveSchema = new Schema({
  vitalSigns: { type: VitalSignsSchema, required: false, default: null },
  physicalExam: { type: PhysicalExamSchema, required: false, default: null },
  additionalFindings: { type: String, required: false, default: null },
  clinicalPhotos: { type: [String], required: false, default: [] },
}, { _id: false })

const PatientSnapshotSchema = new Schema({
  name: { type: String, required: true },
  lastName: { type: String, required: true },
  species: { type: String, required: false, default: null },
  breed: { type: String, required: false, default: null },
  age: { type: Number, required: false, default: null },
  weight: { type: Number, required: false, default: null },
  sex: { type: String, required: false, default: null, enum: ['M', 'F', 'I'] },
  color: { type: String, required: false, default: null },
  photoUrl: { type: String, required: false, default: null },
  tutorName: { type: String, required: false, default: null },
  tutorPhone: { type: String, required: false, default: null },
  tutorEmail: { type: String, required: false, default: null },
  tutorCpf: { type: String, required: false, default: null },
}, { _id: false })

const EvolutionSchema = new Schema({
  evolutionId: { type: String, required: true, default: () => uuidv4() },
  date: { type: Date, required: true },
  author: { type: String, required: true },
  authorId: { type: String, required: true },
  content: { type: String, required: true },
  vitalSigns: { type: Schema.Types.Mixed, required: false, default: null },
  photos: { type: [String], required: false, default: [] },
}, { _id: false, timestamps: false })

const ReportSchema = new Schema({
  reportId: { type: String, required: true, default: () => uuidv4() },
  reportType: {
    type: String,
    required: true,
    enum: ['initial', 'evolution', 'surgical', 'laboratory', 'discharge', 'referral', 'certificate'],
  },
  title: { type: String, required: true },
  content: { type: String, required: true },
  issuedDate: { type: Date, required: true },
  issuedBy: { type: String, required: true },
  signature: { type: String, required: false, default: null },
  isFinal: { type: Boolean, required: false, default: false },
}, { _id: false, timestamps: false })

const AttachmentSchema = new Schema({
  url: { type: String, required: true },
  name: { type: String, required: true },
  type: { type: String, required: true },
}, { _id: false, timestamps: false })

const tb_medical_records = mongoose.model(
  'tb_medical_records',
  new Schema(
    {
      recordId: {
        type: String,
        required: true,
        unique: true,
        default: () => uuidv4(),
      },
      clientId: {
        type: String,
        required: true,
      },
      userId: {
        type: String,
        required: true,
      },
      recordNumber: {
        type: String,
        required: true,
        unique: true,
      },
      patientSnapshot: {
        type: PatientSnapshotSchema,
        required: true,
      },
      appointmentType: {
        type: String,
        required: true,
        enum: ['consultation', 'emergency', 'surgery', 'vaccination', 'laboratory', 'return', 'home_visit'],
      },
      appointmentDate: {
        type: Date,
        required: true,
      },
      appointmentTime: {
        type: String,
        required: false,
        default: null,
      },
      status: {
        type: String,
        required: true,
        enum: ['open', 'in_progress', 'completed', 'cancelled'],
        default: 'open',
      },
      priority: {
        type: String,
        required: false,
        default: 'normal',
        enum: ['low', 'normal', 'high', 'urgent'],
      },
      subjective: {
        type: SubjectiveSchema,
        required: false,
        default: null,
      },
      objective: {
        type: ObjectiveSchema,
        required: false,
        default: null,
      },
      assessment: {
        type: AssessmentSchema,
        required: false,
        default: null,
      },
      plan: {
        type: PlanSchema,
        required: false,
        default: null,
      },
      evolution: {
        type: [EvolutionSchema],
        required: false,
        default: [],
      },
      reports: {
        type: [ReportSchema],
        required: false,
        default: [],
      },
      attachments: {
        type: [AttachmentSchema],
        required: false,
        default: [],
      },
      version: {
        type: Number,
        default: 1,
      },
      deletedAt: {
        type: Date,
        required: false,
        default: null,
      },
      syncStatus: {
        type: String,
        enum: ['synced', 'pending', 'conflict'],
        required: false,
        default: null,
      },
    },
    {
      timestamps: true,
    },
  ),
)

// Índice para as agregações de relatórios (filtro por usuário + período).
tb_medical_records.schema.index({ userId: 1, appointmentDate: 1 })

export default tb_medical_records
