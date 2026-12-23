import multer from 'multer';
import {
  uploadBufferToSupabase,
  deleteFromSupabaseByUrl,
} from '../utils/supabaseStorage.js';

const supabaseStorage = {
  _handleFile(req, file, cb) {
    const chunks = [];
    file.stream.on('data', (chunk) => chunks.push(chunk));
    file.stream.on('error', (err) => cb(err));
    file.stream.on('end', async () => {
      try {
        const buffer = Buffer.concat(chunks);
        const uploaded = await uploadBufferToSupabase({
          buffer,
          originalname: file.originalname,
          mimetype: file.mimetype,
          fieldname: file.fieldname,
          userRole: req.user?.role || '',
          requestPath: `${req.baseUrl || ''}${req.path || ''}`,
        });
        cb(null, uploaded);
      } catch (err) {
        cb(err);
      }
    });
  },
  async _removeFile(req, file, cb) {
    try {
      await deleteFromSupabaseByUrl(file?.path);
      cb(null);
    } catch (err) {
      cb(err);
    }
  },
};

const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'application/pdf',
    'video/mp4',
    'video/webm',
    'video/quicktime',
  ];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only images, PDFs, and videos are allowed.'), false);
  }
};

const upload = multer({
  storage: supabaseStorage,
  fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit for images, PDFs, and videos
  },
});

export default upload;
