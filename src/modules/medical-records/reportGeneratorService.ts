import type { IMedicalRecord, IReport } from '../../types/medicalRecord.ts'

export default class ReportGeneratorService {
  static generateReport(record: IMedicalRecord, report: IReport, professionalName: string, crm?: string): string {
    const patientName = `${record.patientSnapshot.name} ${record.patientSnapshot.lastName}`
    const reportDate = new Date(report.issuedDate).toLocaleDateString('pt-BR')

    const html = `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${report.title}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Georgia', serif; line-height: 1.6; color: #333; padding: 40px; }
    .report-container { max-width: 800px; margin: 0 auto; background: #fff; }
    .header { text-align: center; border-bottom: 2px solid #2c5f2d; padding-bottom: 20px; margin-bottom: 30px; }
    .header h1 { font-size: 18px; color: #2c5f2d; margin-bottom: 5px; }
    .header p { font-size: 14px; color: #666; }
    .section { margin-bottom: 20px; }
    .section h2 { font-size: 14px; color: #2c5f2d; border-bottom: 1px solid #ddd; padding-bottom: 5px; margin-bottom: 10px; }
    .section p, .section li { font-size: 13px; margin-bottom: 5px; }
    .patient-info { background: #f9f9f9; padding: 15px; border-radius: 5px; margin-bottom: 20px; }
    .patient-info .row { display: flex; gap: 20px; margin-bottom: 5px; }
    .patient-info .label { font-weight: bold; min-width: 120px; }
    .content-box { border: 1px solid #ddd; padding: 15px; border-radius: 5px; min-height: 100px; white-space: pre-wrap; }
    .footer { margin-top: 40px; border-top: 2px solid #2c5f2d; padding-top: 20px; }
    .signature { text-align: right; margin-top: 60px; }
    .signature-line { border-top: 1px solid #333; width: 250px; margin-left: auto; }
    .signature-name { font-size: 14px; margin-top: 5px; }
    .signature-crm { font-size: 12px; color: #666; }
    @media print {
      body { padding: 20px; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="report-container">
    <div class="header">
      <h1>${professionalName}</h1>
      ${crm ? `<p>CRM: ${crm}</p>` : ''}
    </div>

    <div class="patient-info">
      <div class="row">
        <span class="label">Paciente:</span>
        <span>${patientName}</span>
      </div>
      ${record.patientSnapshot.species ? `
      <div class="row">
        <span class="label">Espécie:</span>
        <span>${record.patientSnapshot.species}</span>
      </div>` : ''}
      ${record.patientSnapshot.breed ? `
      <div class="row">
        <span class="label">Raça:</span>
        <span>${record.patientSnapshot.breed}</span>
      </div>` : ''}
      ${record.patientSnapshot.age ? `
      <div class="row">
        <span class="label">Idade:</span>
        <span>${record.patientSnapshot.age}</span>
      </div>` : ''}
      ${record.patientSnapshot.weight ? `
      <div class="row">
        <span class="label">Peso:</span>
        <span>${record.patientSnapshot.weight} kg</span>
      </div>` : ''}
      <div class="row">
        <span class="label">Data do Atendimento:</span>
        <span>${new Date(record.appointmentDate).toLocaleDateString('pt-BR')}</span>
      </div>
      <div class="row">
        <span class="label">Tipo de Atendimento:</span>
        <span>${this.translateAppointmentType(record.appointmentType)}</span>
      </div>
      <div class="row">
        <span class="label">Nº Prontuário:</span>
        <span>${record.recordNumber}</span>
      </div>
    </div>

    <div class="section">
      <h2>TÍTULO DO LAUDO</h2>
      <p><strong>${report.title}</strong></p>
    </div>

    <div class="section">
      <h2>CONTEÚDO</h2>
      <div class="content-box">${report.content}</div>
    </div>

    ${record.assessment?.diagnosis ? `
    <div class="section">
      <h2>DIAGNÓSTICO</h2>
      <p>${record.assessment.diagnosis}</p>
      ${record.assessment.prognosis ? `<p><strong>Prognóstico:</strong> ${record.assessment.prognosis}</p>` : ''}
    </div>` : ''}

    ${record.evolution && record.evolution.length > 0 ? `
    <div class="section">
      <h2>HISTÓRICO DE EVOLUÇÃO</h2>
      ${record.evolution.map(e => `
      <div style="margin-bottom: 10px; padding: 10px; background: #f5f5f5; border-radius: 3px;">
        <p><strong>${new Date(e.date).toLocaleDateString('pt-BR')}</strong> - ${e.author}</p>
        <p>${e.content}</p>
      </div>`).join('')}
    </div>` : ''}

    <div class="footer">
      <p>Documento gerado em ${reportDate}</p>
      
      <div class="signature">
        <div class="signature-line"></div>
        <p class="signature-name">${professionalName}</p>
        ${crm ? `<p class="signature-crm">CRM: ${crm}</p>` : ''}
      </div>
    </div>
  </div>
</body>
</html>
    `.trim()

    return html
  }

  private static translateAppointmentType(type: string): string {
    const translations: Record<string, string> = {
      consultation: 'Consulta',
      emergency: 'Emergência',
      surgery: 'Cirurgia',
      vaccination: 'Vacinação',
      laboratory: 'Laboratório',
      return: 'Retorno',
      home_visit: 'Visita Domiciliar',
    }
    return translations[type] || type
  }
}
