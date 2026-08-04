import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { createWriteStream } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { sequelize } from '../config/database.js';
import { env } from '../config/environment.js';
import {
  Attempt,
  Certificate,
  Result,
  Simulation,
  SimulationStudent,
  Student
} from '../models/index.js';
import { HttpError } from '../utils/httpError.js';
import { auditService } from './auditService.js';

const certificateResult = (publicId, transaction) =>
  Result.findOne({
    where: { publicId },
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
      },
      { model: Certificate, as: 'constancia', required: false }
    ],
    transaction
  });

const renderPdf = async ({ result, code, target }) => {
  await mkdir(path.dirname(target), { recursive: true });
  const verificationUrl = `${env.APP_BASE_URL}/constancias/verificar/${code}`;
  const qr = await QRCode.toDataURL(verificationUrl, {
    errorCorrectionLevel: 'M',
    width: 260,
    margin: 1,
    color: { dark: '#06152D', light: '#FFFFFF' }
  });
  const qrBuffer = Buffer.from(qr.split(',')[1], 'base64');
  const student = result.intento.asignacion.alumno;
  const simulation = result.intento.asignacion.simulacro;
  const document = new PDFDocument({ size: 'A4', margin: 52, info: { Title: 'Constancia GALENO SIMULA' } });
  const stream = createWriteStream(target);
  document.pipe(stream);
  document.rect(0, 0, 595.28, 841.89).fill('#F5F7FB');
  document.roundedRect(28, 28, 539, 786, 16).fillAndStroke('#FFFFFF', '#D9E2EC');
  document.rect(28, 28, 539, 16).fill('#06152D');
  document.fillColor('#06152D').font('Helvetica-Bold').fontSize(25).text('GALENO', 52, 67);
  document.fillColor('#52667A').font('Helvetica').fontSize(10).text('PLATAFORMA ACADÉMICA', 52, 98);
  document
    .fillColor('#0B4F7A')
    .font('Helvetica-Bold')
    .fontSize(11)
    .text('COLEGIO CLAUDIO GALENO · PUNO', 52, 135, { align: 'center', width: 491 });
  document
    .fillColor('#102A43')
    .fontSize(20)
    .text('CONSTANCIA DE PARTICIPACIÓN Y RESULTADO', 70, 175, { align: 'center', width: 455 });
  document.fillColor('#52667A').font('Helvetica').fontSize(11).text('EN SIMULACRO DE ADMISIÓN', 70, 205, {
    align: 'center',
    width: 455
  });
  document.rect(60, 165, 475, 80).fill('#FFFFFF');
  document
    .fillColor('#102A43')
    .font('Helvetica-Bold')
    .fontSize(18)
    .text('CONSTANCIA DE PARTICIPACION', 70, 170, { align: 'center', width: 455 });
  document
    .fillColor('#102A43')
    .font('Helvetica-Bold')
    .fontSize(18)
    .text('Y RESULTADO', 70, 194, { align: 'center', width: 455 });
  document
    .fillColor('#52667A')
    .font('Helvetica')
    .fontSize(10)
    .text('EN SIMULACRO DE ADMISION', 70, 222, { align: 'center', width: 455 });
  document
    .fillColor('#102A43')
    .fontSize(12)
    .text('Se deja constancia de que', 70, 255, { align: 'center', width: 455 });
  document
    .font('Helvetica-Bold')
    .fontSize(22)
    .fillColor('#06152D')
    .text(`${student.nombres} ${student.apellidoPaterno} ${student.apellidoMaterno}`, 62, 285, {
      align: 'center',
      width: 471
    });
  document
    .font('Helvetica')
    .fontSize(11)
    .fillColor('#52667A')
    .text(`Código ${student.codigo} · DNI ****${student.dni.slice(-4)}`, 70, 325, {
      align: 'center',
      width: 455
    });
  document
    .fillColor('#102A43')
    .fontSize(12)
    .text('participó y obtuvo el siguiente resultado en', 70, 365, { align: 'center', width: 455 });
  document
    .font('Helvetica-Bold')
    .fontSize(15)
    .text(simulation.nombre, 70, 393, { align: 'center', width: 455 });
  const simulationNameHeight = document.heightOfString(simulation.nombre, { width: 455, align: 'center' });
  const metricsY = Math.max(455, 393 + simulationNameHeight + 28);
  [
    ['PUNTAJE', `${Number(result.puntaje).toFixed(1)} / ${Number(result.puntajeMaximo).toFixed(0)}`],
    ['PORCENTAJE', `${Number(result.porcentaje).toFixed(1)}%`],
    ['NIVEL', result.nivel.replaceAll('_', ' ').toUpperCase()]
  ].forEach(([label, value], index) => {
    const x = 65 + index * 157;
    document.roundedRect(x, metricsY, 143, 72, 8).fill('#EEF3F8');
    document.fillColor('#52667A').font('Helvetica').fontSize(8).text(label, x, metricsY + 15, {
      align: 'center',
      width: 143
    });
    document.fillColor('#06152D').font('Helvetica-Bold').fontSize(11).text(value, x, metricsY + 34, {
      align: 'center',
      width: 143
    });
  });
  document.image(qrBuffer, 70, 570, { width: 105 });
  document.fillColor('#102A43').font('Helvetica-Bold').fontSize(10).text('Verificación pública', 195, 584);
  document.fillColor('#52667A').font('Helvetica').fontSize(9).text(verificationUrl, 195, 602, { width: 300 });
  document.text(`Código único: ${code}`, 195, 629);
  document.text(`Responsable: ${env.CERTIFICATE_SIGNER}`, 195, 647);
  document
    .fillColor('#52667A')
    .fontSize(8)
    .text(
      'Documento interno de participación y resultado. No constituye certificado de ingreso ni documento oficial de una universidad.',
      62,
      732,
      { align: 'center', width: 471 }
    );
  document.end();
  await new Promise((resolve, reject) => {
    stream.on('finish', resolve);
    stream.on('error', reject);
  });
};

class CertificateService {
  async issue(resultPublicId, actor) {
    return sequelize.transaction(async (transaction) => {
      const result = await certificateResult(resultPublicId, transaction);
      if (!result) throw new HttpError(404, 'Resultado no encontrado.', 'RESULT_NOT_FOUND');
      if (result.constancia?.estado === 'activo') return result.constancia;
      const code = `GAL-${new Date().getFullYear()}-${randomBytes(8).toString('hex').toUpperCase()}`;
      const relativePath = path.join('storage', 'certificates', `${code}.pdf`);
      await renderPdf({ result, code, target: path.resolve(relativePath) });
      const certificate = await Certificate.create(
        {
          resultadoId: result.id,
          codigo: code,
          archivoRuta: relativePath.replaceAll('\\', '/'),
          emitidoEn: new Date(),
          emitidoPorId: actor.userId,
          estado: 'activo'
        },
        { transaction }
      );
      await auditService.register(
        {
          userId: actor.userId,
          action: 'emision_constancia',
          entity: 'constancia',
          entityId: certificate.publicId,
          ip: actor.ip,
          data: { codigo: code }
        },
        transaction
      );
      return certificate;
    });
  }

  findByCode(code) {
    return Certificate.findOne({
      where: { codigo: code },
      include: [
        {
          model: Result,
          as: 'resultado',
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
          ]
        }
      ]
    });
  }

  async refreshPdf(certificate) {
    await renderPdf({
      result: certificate.resultado,
      code: certificate.codigo,
      target: path.resolve(certificate.archivoRuta)
    });
    return certificate;
  }
}

export const certificateService = new CertificateService();
