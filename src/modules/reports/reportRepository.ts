import tb_medical_records from '../../domain/schemas/tb_medical_records.ts'
import tb_clients from '../../domain/schemas/tb_clients.ts'

export interface ReportPeriod {
  userId: string
  start: Date
  end: Date
}

function periodMatch(p: ReportPeriod, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    userId: p.userId,
    deletedAt: null,
    appointmentDate: { $gte: p.start, $lte: p.end },
    ...extra,
  }
}

/**
 * Junta tb_clients para trazer o NOME atual do cliente (nunca IDs). Se o
 * cliente não existir mais (soft-delete), usa o patientSnapshot do registro.
 */
const CLIENT_LOOKUP = [
  { $lookup: { from: 'tb_clients', localField: 'clientId', foreignField: 'clientId', as: 'client' } },
  { $unwind: { path: '$client', preserveNullAndEmptyArrays: true } },
  {
    $addFields: {
      clientName: {
        $trim: {
          input: {
            $concat: [
              { $ifNull: ['$client.name', { $ifNull: ['$patientSnapshot.name', ''] }] },
              ' ',
              { $ifNull: ['$client.lastName', { $ifNull: ['$patientSnapshot.lastName', ''] }] },
            ],
          },
        },
      },
    },
  },
]

export default class ReportRepository {
  static async getTotals(p: ReportPeriod) {
    const rows = await tb_medical_records.aggregate([
      { $match: periodMatch(p) },
      {
        $group: {
          _id: null,
          totalRecords: { $sum: 1 },
          totalCompleted: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          totalCancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
          totalOpen: { $sum: { $cond: [{ $in: ['$status', ['open', 'in_progress']] }, 1, 0] } },
          distinctClients: { $addToSet: '$clientId' },
        },
      },
      {
        $project: {
          _id: 0,
          totalRecords: 1,
          totalCompleted: 1,
          totalCancelled: 1,
          totalOpen: 1,
          totalClientsAttended: { $size: '$distinctClients' },
        },
      },
    ])
    return (
      rows[0] || { totalRecords: 0, totalCompleted: 0, totalCancelled: 0, totalOpen: 0, totalClientsAttended: 0 }
    )
  }

  /** Agrupa por campo do registro (ex.: appointmentType/status/priority). */
  static async getGroupBy(p: ReportPeriod, field: string) {
    return tb_medical_records.aggregate([
      { $match: periodMatch(p) },
      { $group: { _id: `$${field}`, count: { $sum: 1 } } },
      { $project: { _id: 0, key: '$_id', count: 1 } },
      { $sort: { count: -1 } },
    ])
  }

  static async getTimeline(p: ReportPeriod) {
    return tb_medical_records.aggregate([
      { $match: periodMatch(p) },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$appointmentDate' } },
          count: { $sum: 1 },
        },
      },
      { $project: { _id: 0, date: '$_id', count: 1 } },
      { $sort: { date: 1 } },
    ])
  }

  static async getPeakHours(p: ReportPeriod) {
    return tb_medical_records.aggregate([
      { $match: periodMatch(p) },
      { $group: { _id: { $hour: '$appointmentDate' }, count: { $sum: 1 } } },
      { $project: { _id: 0, hour: '$_id', count: 1 } },
      { $sort: { hour: 1 } },
    ])
  }

  static async getTopClients(p: ReportPeriod, limit = 10) {
    return tb_medical_records.aggregate([
      { $match: periodMatch(p) },
      ...CLIENT_LOOKUP,
      {
        $group: {
          _id: '$clientId',
          name: { $first: '$clientName' },
          count: { $sum: 1 },
          lastAppointment: { $max: '$appointmentDate' },
        },
      },
      { $project: { _id: 0, clientId: '$_id', name: 1, count: 1, lastAppointment: 1 } },
      { $sort: { count: -1, name: 1 } },
      { $limit: limit },
    ])
  }

  static async countNewClients(p: ReportPeriod): Promise<number> {
    return tb_clients.countDocuments({
      userId: p.userId,
      deletedAt: null,
      createdAt: { $gte: p.start, $lte: p.end },
    })
  }

  static async getPatients(p: ReportPeriod, search: string | undefined, page: number, limit: number) {
    const match: Record<string, unknown> = periodMatch(p)
    if (search) {
      match['$or'] = [
        { 'patientSnapshot.name': { $regex: search, $options: 'i' } },
        { 'patientSnapshot.lastName': { $regex: search, $options: 'i' } },
      ]
    }

    const rows = await tb_medical_records.aggregate([
      { $match: match },
      ...CLIENT_LOOKUP,
      {
        $group: {
          _id: '$clientId',
          name: { $first: '$clientName' },
          totalRecords: { $sum: 1 },
          completedCount: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          cancelledCount: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
          lastAppointment: { $max: '$appointmentDate' },
          types: { $addToSet: '$appointmentType' },
        },
      },
      { $project: { _id: 0, clientId: '$_id', name: 1, totalRecords: 1, completedCount: 1, cancelledCount: 1, lastAppointment: 1, types: 1 } },
      { $sort: { name: 1 } },
      {
        $facet: {
          items: [{ $skip: (page - 1) * limit }, { $limit: limit }],
          total: [{ $count: 'count' }],
        },
      },
    ])

    const total = rows[0]?.total?.[0]?.count || 0
    return { items: rows[0]?.items || [], total, page, limit, totalPages: Math.ceil(total / limit) }
  }

  static async getClient(p: ReportPeriod, clientId: string) {
    return tb_clients.findOne({ userId: p.userId, clientId, deletedAt: null }).lean()
  }

  static async getRecordsForClient(p: ReportPeriod, clientId: string) {
    return tb_medical_records
      .find(periodMatch(p, { clientId }))
      .sort({ appointmentDate: -1 })
      .lean()
  }

  static async getReturns(p: ReportPeriod) {
    return tb_medical_records.aggregate([
      { $match: periodMatch(p, { appointmentType: 'return' }) },
      ...CLIENT_LOOKUP,
      {
        $project: {
          _id: 0,
          recordId: 1,
          clientId: 1,
          name: '$clientName',
          nextReturn: '$appointmentDate',
          status: 1,
        },
      },
      { $sort: { nextReturn: 1 } },
    ])
  }

  /** Registros crus do período (usados no export CSV). */
  static async getRecordsForExport(p: ReportPeriod, clientId?: string) {
    return tb_medical_records.aggregate([
      { $match: periodMatch(p, clientId ? { clientId } : {}) },
      ...CLIENT_LOOKUP,
      {
        $project: {
          _id: 0,
          recordId: 1,
          clientId: 1,
          name: '$clientName',
          appointmentType: 1,
          appointmentDate: 1,
          status: 1,
          priority: 1,
          'subjective.chiefComplaint': 1,
          'assessment.diagnosis': 1,
          'objective.vitalSigns.weight': 1,
          'objective.vitalSigns.temperature': 1,
        },
      },
      { $sort: { appointmentDate: 1 } },
    ])
  }
}
