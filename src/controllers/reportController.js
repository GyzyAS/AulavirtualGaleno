import { reportService } from '../services/reportService.js';

export const reportController = {
  async studentsExcel(_request, response) {
    const buffer = await reportService.studentsExcel();
    response
      .set('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .set('content-disposition', 'attachment; filename="galeno-alumnos.xlsx"')
      .send(buffer);
  },

  async excel(_request, response) {
    const buffer = await reportService.excel();
    response
      .set('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .set('content-disposition', 'attachment; filename="galeno-resultados.xlsx"')
      .send(buffer);
  },

  async pdf(_request, response) {
    const buffer = await reportService.pdf();
    response
      .set('content-type', 'application/pdf')
      .set('content-disposition', 'attachment; filename="galeno-resultados.pdf"')
      .send(buffer);
  }
};
