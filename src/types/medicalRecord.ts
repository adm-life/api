export type SyncStatus = 'synced' | 'pending' | 'conflict'
export type AppointmentType = 'consultation' | 'emergency' | 'surgery' | 'vaccination' | 'laboratory' | 'return' | 'home_visit'
export type RecordStatus = 'open' | 'in_progress' | 'completed' | 'cancelled'
export type Priority = 'low' | 'normal' | 'high' | 'urgent'
export type Sex = 'M' | 'F' | 'I'
export type Severity = 'mild' | 'moderate' | 'severe' | 'critical'
export type ReportType = 'initial' | 'evolution' | 'surgical' | 'laboratory' | 'discharge' | 'referral' | 'certificate'
export type AttachmentFileType = 'image' | 'pdf' | 'document' | 'lab_result'
export type ExamUrgency = 'routine' | 'urgent'

export interface IPatientSnapshot {
  name: string
  lastName: string
  species: string | null
  breed: string | null
  age: number | null
  weight: number | null
  sex: Sex | null
  color: string | null
  photoUrl: string | null
  tutorName: string | null
  tutorPhone: string | null
  tutorEmail: string | null
  tutorCpf: string | null
}

export interface IVitalSigns {
  heartRate: number | null
  respiratoryRate: number | null
  temperature: number | null
  bloodPressure: {
    systolic: number | null
    diastolic: number | null
  } | null
  oxygenSaturation: number | null
  weight: number | null
  bodyConditionScore: number | null
  mucosaColor: string | null
  capillaryRefillTime: number | null
}

export interface IPhysicalExam {
  generalAppearance: string | null
  skin: string | null
  lymphNodes: string | null
  head: string | null
  eyes: string | null
  ears: string | null
  nose: string | null
  mouth: string | null
  neck: string | null
  thorax: string | null
  abdomen: string | null
  spine: string | null
  limbs: string | null
  neurological: string | null
  musculoskeletal: string | null
  urogenital: string | null
  rectal: string | null
}

export interface ISubjective {
  chiefComplaint: string | null
  historyOfIllness: string | null
  symptoms: string[] | null
  symptomOnset: string | null
  painScale: number | null
  previousTreatments: string | null
  allergies: string | null
  currentMedications: string | null
  familyHistory: string | null
  lifestyleHistory: string | null
}

export interface IObjective {
  vitalSigns: IVitalSigns | null
  physicalExam: IPhysicalExam | null
  additionalFindings: string | null
  clinicalPhotos: string[]
}

export interface IAssessment {
  diagnosis: string | null
  differentialDiagnoses: string[] | null
  icdCode: string | null
  severity: Severity | null
  prognosis: string | null
  clinicalNotes: string | null
}

export interface IPrescription {
  drugName: string | null
  genericName: string | null
  dosage: string | null
  frequency: string | null
  route: string | null
  duration: string | null
  instructions: string | null
  quantity: string | null
}

export interface IProcedure {
  procedureName: string | null
  description: string | null
  date: Date | null
  cost: number | null
}

export interface ISurgery {
  surgeryName: string | null
  description: string | null
  date: Date | null
  surgeon: string | null
  anesthesia: string | null
  complications: string | null
}

export interface IVaccine {
  vaccineName: string | null
  dateApplied: Date | null
  nextDueDate: Date | null
  batch: string | null
  manufacturer: string | null
}

export interface ILabOrder {
  examType: string | null
  urgency: ExamUrgency
  instructions: string | null
  dateOrdered: Date | null
}

export interface IReferral {
  specialty: string | null
  reason: string | null
  professional: string | null
}

export interface IPlan {
  treatmentPlan: string | null
  prescriptions: IPrescription[]
  procedures: IProcedure[]
  surgeries: ISurgery[]
  vaccines: IVaccine[]
  labOrders: ILabOrder[]
  referrals: IReferral[]
  returnDate: Date | null
  returnInstructions: string | null
  restrictions: string | null
  additionalNotes: string | null
}

export interface IEvolution {
  evolutionId: string
  date: Date
  author: string
  authorId: string
  content: string
  vitalSigns: Record<string, unknown> | null
  photos: string[]
}

export interface IReport {
  reportId: string
  reportType: ReportType
  title: string
  content: string
  issuedDate: Date
  issuedBy: string
  signature: string | null
  isFinal: boolean
}

export interface IAttachment {
  url: string
  name: string
  type: string
}

export interface IMedicalRecord {
  recordId: string
  clientId: string
  userId: string
  recordNumber: string
  patientSnapshot: IPatientSnapshot
  appointmentType: AppointmentType
  appointmentDate: Date
  appointmentTime: string | null
  status: RecordStatus
  priority: Priority
  subjective: ISubjective | null
  objective: IObjective | null
  assessment: IAssessment | null
  plan: IPlan | null
  evolution: IEvolution[]
  reports: IReport[]
  attachments: IAttachment[]
  version: number
  deletedAt: Date | null
  syncStatus: SyncStatus | null
  createdAt: Date
  updatedAt: Date
}

export interface IMedicalRecordCreate {
  userId: string
  clientId: string
  appointmentType: AppointmentType
  appointmentDate: Date
  appointmentTime?: string
  priority?: Priority
  subjective?: Partial<ISubjective>
  objective?: Partial<IObjective>
  assessment?: Partial<IAssessment>
  plan?: Partial<IPlan>
}

export interface IMedicalRecordUpdate {
  appointmentType?: AppointmentType
  appointmentDate?: Date
  appointmentTime?: string
  status?: RecordStatus
  priority?: Priority
  subjective?: Partial<ISubjective>
  objective?: Partial<IObjective>
  assessment?: Partial<IAssessment>
  plan?: Partial<IPlan>
}

export interface IEvolutionCreate {
  content: string
  vitalSigns?: Record<string, unknown>
  photos?: string[]
}

export interface IEvolutionUpdate {
  content?: string
  vitalSigns?: Record<string, unknown>
  photos?: string[]
}

export interface IReportCreate {
  reportType: ReportType
  title: string
  content: string
  signature?: string
  isFinal?: boolean
}

export interface IAttachmentCreate {
  url: string
  name: string
  type: string
}
