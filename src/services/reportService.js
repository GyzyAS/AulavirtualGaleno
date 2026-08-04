import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import {
  Attempt,
  Grade,
  Result,
  Section,
  Simulation,
  SimulationStudent,
  Student,
  User
} from '../models/index.js';

const reportResults = () =>
  Result.findAll({
    include: [
      {
        model: Attempt,
        as: 'intento',
        include: [
          {
            model: SimulationStudent,
            as: 'asignacion',
            include: [
              { model: Student, as: 'alumno' },
              { model: Simulation, as: 'simulacro' }
            ]
          }
        ]
      }
    ],
    order: [['creado_en', 'DESC']]
  });

class ReportService {
  async studentsExcel() {
    const students = await Student.findAll({
      include: [
        { model: Grade, as: 'grado' },
        { model: Section, as: 'seccion' },
        { model: User, as: 'usuario', attributes: ['usuario', 'ultimoAcceso'] }
      ],
      order: [['apellidoPaterno', 'ASC']]
    });
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'GALENO SIMULA';
    const sheet = workbook.addWorksheet('Alumnos');
    sheet.columns = [
      { header: 'Código', key: 'code', width: 18 },
      { header: 'DNI', key: 'dni', width: 13 },
      { header: 'Nombres', key: 'names', width: 24 },
      { header: 'Apellido paterno', key: 'father', width: 20 },
      { header: 'Apellido materno', key: 'mother', width: 20 },
      { header: 'Grado', key: 'grade', width: 24 },
      { header: 'Sección', key: 'section', width: 16 },
      { header: 'Usuario', key: 'user', width: 18 },
      { header: 'Estado', key: 'state', width: 14 },
      { header: 'Último acceso', key: 'lastAccess', width: 22 }
    ];
    students.forEach((student) =>
      sheet.addRow({
        code: student.codigo,
        dni: student.dni,
        names: student.nombres,
        father: student.apellidoPaterno,
        mother: student.apellidoMaterno,
        grade: student.grado.nombre,
        section: student.seccion.nombre,
        user: student.usuario.usuario,
        state: student.estado,
        lastAccess: student.usuario.ultimoAcceso
      })
    );
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF06152D' } };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    sheet.autoFilter = { from: 'A1', to: 'J1' };
    return workbook.xlsx.writeBuffer();
  }

  async excel() {
    const results = await reportResults();
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'GALENO SIMULA';
    workbook.created = new Date();
    const sheet = workbook.addWorksheet('Resultados');
    sheet.columns = [
      { header: 'Alumno', key: 'student', width: 34 },
      { header: 'Código', key: 'code', width: 18 },
      { header: 'Simulacro', key: 'simulation', width: 42 },
      { header: 'Puntaje', key: 'score', width: 14 },
      { header: 'Porcentaje', key: 'percentage', width: 14 },
      { header: 'Correctas', key: 'correct', width: 12 },
      { header: 'Incorrectas', key: 'incorrect', width: 12 },
      { header: 'En blanco', key: 'blank', width: 12 },
      { header: 'Nivel', key: 'level', width: 18 },
      { header: 'Fecha', key: 'date', width: 22 }
    ];
    results.forEach((result) => {
      const student = result.intento.asignacion.alumno;
      sheet.addRow({
        student: `${student.nombres} ${student.apellidoPaterno} ${student.apellidoMaterno}`,
        code: student.codigo,
        simulation: result.intento.asignacion.simulacro.nombre,
        score: Number(result.puntaje),
        percentage: Number(result.porcentaje) / 100,
        correct: result.correctas,
        incorrect: result.incorrectas,
        blank: result.enBlanco,
        level: result.nivel.replaceAll('_', ' '),
        date: result.creado_en
      });
    });
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF06152D' } };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    sheet.autoFilter = { from: 'A1', to: 'J1' };
    sheet.getColumn('percentage').numFmt = '0.00%';
    sheet.eachRow((row, index) => {
      if (index > 1 && index % 2 === 0) {
        row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F7FB' } };
      }
    });
    return workbook.xlsx.writeBuffer();
  }

  async pdf() {
    const results = await reportResults();
    const document = new PDFDocument({ size: 'A4', margin: 42 });
    const chunks = [];
    document.on('data', (chunk) => chunks.push(chunk));
    document.rect(0, 0, 595, 110).fill('#06152D');
    document.fillColor('#F5C518').font('Helvetica-Bold').fontSize(22).text('GALENO SIMULA', 42, 38);
    document.fillColor('#FFFFFF').font('Helvetica').fontSize(10).text('Reporte consolidado de resultados', 42, 70);
    document.fillColor('#102A43').font('Helvetica-Bold').fontSize(15).text('Resumen institucional', 42, 138);
    document.font('Helvetica').fontSize(10).fillColor('#52667A').text(`Resultados: ${results.length}`, 42, 165);
    const average = results.length
      ? results.reduce((sum, result) => sum + Number(result.porcentaje), 0) / results.length
      : 0;
    document.text(`Promedio: ${average.toFixed(2)}%`, 180, 165);
    document.text(`Generado: ${new Date().toLocaleString('es-PE')}`, 330, 165);
    let y = 210;
    results.forEach((result, index) => {
      if (y > 750) {
        document.addPage();
        y = 50;
      }
      const student = result.intento.asignacion.alumno;
      document
        .roundedRect(42, y, 511, 54, 6)
        .fill(index % 2 === 0 ? '#F5F7FB' : '#FFFFFF');
      document
        .fillColor('#102A43')
        .font('Helvetica-Bold')
        .fontSize(9)
        .text(`${student.nombres} ${student.apellidoPaterno}`, 54, y + 12, { width: 210 });
      document
        .font('Helvetica')
        .fillColor('#52667A')
        .text(result.intento.asignacion.simulacro.nombre, 54, y + 29, { width: 280 });
      document
        .font('Helvetica-Bold')
        .fillColor('#0B4F7A')
        .fontSize(14)
        .text(`${Number(result.porcentaje).toFixed(1)}%`, 450, y + 18, { width: 80, align: 'right' });
      y += 62;
    });
    document.end();
    return new Promise((resolve, reject) => {
      document.on('end', () => resolve(Buffer.concat(chunks)));
      document.on('error', reject);
    });
  }
}

export const reportService = new ReportService();
