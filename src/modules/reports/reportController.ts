import type { Request, Response } from 'express'
import ReportService from './reportService.ts'

function getUserId(req: Request): string {
  return req.auth?.sub || ''
}

export default class ReportController {
  static async getSummary(req: Request, res: Response): Promise<void> {
    try {
      const { startDate, endDate } = req.query as { startDate?: string; endDate?: string }
      const data = await ReportService.getSummary(getUserId(req), startDate, endDate)
      res.json({ success: true, data })
    } catch (error: any) {
      const status = error?.message?.includes('Data') || error?.message?.includes('Período') ? 400 : 500
      res.status(status).json({ success: false, message: error?.message || 'Erro ao gerar relatório' })
    }
  }

  static async getPatients(req: Request, res: Response): Promise<void> {
    try {
      const { startDate, endDate, search, page, limit } = req.query as Record<string, string | undefined>
      const data = await ReportService.getPatients(
        getUserId(req),
        startDate,
        endDate,
        search,
        page ? Number(page) : 1,
        limit ? Number(limit) : 20,
      )
      res.json({ success: true, data })
    } catch (error: any) {
      res.status(error?.message?.includes('Data') || error?.message?.includes('Período') ? 400 : 500).json({
        success: false,
        message: error?.message || 'Erro ao gerar relatório',
      })
    }
  }

  static async getPatientDetail(req: Request, res: Response): Promise<void> {
    try {
      const clientId = String(req.params['clientId'])
      const { startDate, endDate } = req.query as { startDate?: string; endDate?: string }
      const data = await ReportService.getPatientDetail(getUserId(req), clientId, startDate, endDate)
      res.json({ success: true, data })
    } catch (error: any) {
      const notFound = error?.message === 'Cliente não encontrado'
      res.status(notFound ? 404 : error?.message?.includes('Data') || error?.message?.includes('Período') ? 400 : 500).json({
        success: false,
        message: error?.message || 'Erro ao gerar relatório',
      })
    }
  }

  static async getReturns(req: Request, res: Response): Promise<void> {
    try {
      const { startDate, endDate } = req.query as { startDate?: string; endDate?: string }
      const data = await ReportService.getReturns(getUserId(req), startDate, endDate)
      res.json({ success: true, data })
    } catch (error: any) {
      res.status(error?.message?.includes('Data') || error?.message?.includes('Período') ? 400 : 500).json({
        success: false,
        message: error?.message || 'Erro ao gerar relatório',
      })
    }
  }

  static async exportCsv(req: Request, res: Response): Promise<void> {
    try {
      const { format, scope, clientId, startDate, endDate } = req.query as Record<string, string | undefined>
      if (format !== 'csv') {
        res.status(400).json({ success: false, message: 'Formato não suportado. Use format=csv' })
        return
      }
      if (!['summary', 'patients', 'patient'].includes(scope || '')) {
        res.status(400).json({ success: false, message: 'scope deve ser summary, patients ou patient' })
        return
      }
      const csv = await ReportService.getExportCsv(getUserId(req), scope || 'summary', clientId, startDate, endDate)
      const fileName = `relatorio-${scope || 'summary'}-${new Date().toISOString().slice(0, 10)}.csv`
      res.setHeader('Content-Type', 'text/csv; charset=utf-8')
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)
      res.status(200).send(`\uFEFF${csv}`)
    } catch (error: any) {
      res.status(error?.message?.includes('Data') || error?.message?.includes('Período') ? 400 : 500).json({
        success: false,
        message: error?.message || 'Erro ao exportar relatório',
      })
    }
  }
}
