import path from 'node:path';
import { certificateService } from '../services/certificateService.js';
import { HttpError } from '../utils/httpError.js';

const accessibleCertificate = async (request) => {
  const certificate = await certificateService.findByCode(request.params.codigo);
  if (!certificate || certificate.estado !== 'activo') {
    throw new HttpError(404, 'Constancia no encontrada o revocada.', 'CERTIFICATE_NOT_FOUND');
  }
  const isAdmin = request.session.user.role === 'administrador';
  const ownerUserId = certificate.resultado.intento.asignacion.alumno.usuarioId;
  if (!isAdmin && ownerUserId !== request.session.user.id) {
    throw new HttpError(403, 'No puedes consultar esta constancia.', 'FORBIDDEN');
  }
  const root = path.resolve('storage/certificates');
  const target = path.resolve(certificate.archivoRuta);
  if (!target.startsWith(`${root}${path.sep}`)) {
    throw new HttpError(500, 'La ruta de la constancia no es válida.', 'INVALID_CERTIFICATE_PATH');
  }
  return { certificate, target };
};

export const certificateController = {
  async issue(request, response) {
    const certificate = await certificateService.issue(request.params.resultId, {
      userId: request.session.user.id,
      ip: request.ip
    });
    request.flash('success', `Constancia ${certificate.codigo} emitida correctamente.`);
    response.redirect('/admin/constancias');
  },

  async verify(request, response) {
    const certificate = await certificateService.findByCode(request.params.codigo);
    response.status(certificate ? 200 : 404).render('certificates/verify', {
      title: certificate ? 'Constancia verificada' : 'Constancia no encontrada',
      certificate
    });
  },

  async preview(request, response) {
    const { certificate } = await accessibleCertificate(request);
    response.render('certificates/preview', {
      title: 'Vista previa del certificado',
      certificate,
      backUrl: request.session.user.role === 'administrador' ? '/admin/constancias' : '/alumno/constancias'
    });
  },

  async file(request, response) {
    const { certificate, target } = await accessibleCertificate(request);
    response.type('application/pdf');
    response.set('Content-Disposition', `inline; filename="${certificate.codigo}.pdf"`);
    response.sendFile(target);
  },

  async download(request, response) {
    const { certificate, target } = await accessibleCertificate(request);
    response.download(target, `${certificate.codigo}.pdf`);
  }
};
