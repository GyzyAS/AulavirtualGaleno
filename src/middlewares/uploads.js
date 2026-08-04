import multer from 'multer';
import { env } from '../config/environment.js';
import { HttpError } from '../utils/httpError.js';

const supportedImages = new Set(['image/jpeg', 'image/png', 'image/webp']);

export const questionImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.UPLOAD_MAX_MB * 1024 * 1024, files: 1 },
  fileFilter: (_request, file, callback) => {
    if (!supportedImages.has(file.mimetype)) {
      return callback(new HttpError(422, 'La imagen debe ser JPG, PNG o WebP.', 'INVALID_IMAGE_TYPE'));
    }
    return callback(null, true);
  }
});
