import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

let cachedClient = null;
let cachedConfigKey = '';
let ensuredBucketName = '';

const FIELD_FOLDER_MAP = {
  avatar: 'patients',
  profileImage: 'doctors',
  image: 'blogs',
  file: 'consultations/files',
};

/**
 * Resolves a descriptive Supabase Storage folder based on endpoint, role, fieldname, and file type.
 */
export const resolveSupabaseFolder = ({
  fieldname = 'file',
  mimetype = '',
  originalname = '',
  userRole = '',
  requestPath = '',
} = {}) => {
  const pathLower = String(requestPath || '').toLowerCase();
  const roleLower = String(userRole || '').toLowerCase();
  const mimeLower = String(mimetype || '').toLowerCase();
  const isPdf = mimeLower === 'application/pdf' || String(originalname).toLowerCase().endsWith('.pdf');

  if (fieldname === 'image' || pathLower.includes('/blogs')) {
    return 'blogs';
  }

  if (fieldname === 'profileImage' || pathLower.includes('/doctors')) {
    return 'doctors';
  }

  if (fieldname === 'avatar' || pathLower.includes('/avatar') || pathLower.includes('/register')) {
    if (roleLower === 'doctor') return 'doctors';
    if (roleLower === 'admin') return 'admins';
    return 'patients';
  }

  if (fieldname === 'file' || pathLower.includes('/chat')) {
    if (isPdf) return 'consultations/documents';
    if (mimeLower.startsWith('video/')) return 'consultations/videos';
    if (mimeLower.startsWith('image/')) return 'consultations/images';
    return 'consultations/files';
  }

  return FIELD_FOLDER_MAP[fieldname] || 'misc';
};

export const getSupabaseStorageBucket = () =>
  (process.env.SUPABASE_STORAGE_BUCKET || 'carenova-media').trim() || 'carenova-media';

export const isSupabaseConfigured = () =>
  Boolean(
    process.env.SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );

const getSupabaseClient = () => {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !key) {
    throw new Error(
      'Supabase Storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env.'
    );
  }

  const configKey = `${url}::${key}`;
  if (!cachedClient || cachedConfigKey !== configKey) {
    cachedClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    cachedConfigKey = configKey;
    ensuredBucketName = '';
  }

  return cachedClient;
};

const ensurePublicBucket = async (supabase, bucket) => {
  if (ensuredBucketName === bucket) return;

  const { data: existing, error: getErr } = await supabase.storage.getBucket(bucket);
  if (existing) {
    if (!existing.public) {
      await supabase.storage.updateBucket(bucket, { public: true });
    }
    ensuredBucketName = bucket;
    return;
  }

  const isNotFound =
    getErr?.statusCode === '404' ||
    getErr?.status === 404 ||
    /not found/i.test(getErr?.message || '');

  if (!isNotFound && getErr) {
    throw new Error(`Supabase bucket check failed: ${getErr.message}`);
  }

  const { error: createErr } = await supabase.storage.createBucket(bucket, {
    public: true,
    fileSizeLimit: 50 * 1024 * 1024,
  });

  if (createErr && !/already exists/i.test(createErr.message || '')) {
    throw new Error(`Failed to create Supabase bucket "${bucket}": ${createErr.message}`);
  }

  ensuredBucketName = bucket;
};

export const checkSupabaseConnection = async () => {
  if (!isSupabaseConfigured()) {
    return { configured: false, connected: false, bucket: getSupabaseStorageBucket(), message: 'Missing env keys' };
  }
  try {
    const supabase = getSupabaseClient();
    const bucket = getSupabaseStorageBucket();
    await ensurePublicBucket(supabase, bucket);
    return { configured: true, connected: true, bucket };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      bucket: getSupabaseStorageBucket(),
      message: err?.message || 'Supabase connection failed',
    };
  }
};

const sanitizeFilename = (originalname = 'upload') => {
  const cleaned = String(originalname)
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9._-]/g, '');
  return cleaned || 'upload';
};

export const uploadBufferToSupabase = async ({
  buffer,
  originalname,
  mimetype,
  fieldname = 'file',
  userRole = '',
  requestPath = '',
  folderOverride = null,
  objectPathOverride = null,
  upsert = false,
}) => {
  const supabase = getSupabaseClient();
  const bucket = getSupabaseStorageBucket();

  await ensurePublicBucket(supabase, bucket);

  const folder =
    folderOverride ||
    resolveSupabaseFolder({
      fieldname,
      mimetype,
      originalname,
      userRole,
      requestPath,
    });
  const safeName = sanitizeFilename(originalname);
  const uniquePrefix = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  const objectPath = objectPathOverride || `${folder}/${uniquePrefix}-${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(objectPath, buffer, {
      contentType: mimetype || 'application/octet-stream',
      cacheControl: '3600',
      upsert,
    });

  if (uploadError) {
    throw new Error(`Supabase upload failed: ${uploadError.message}`);
  }

  const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(objectPath);
  if (!urlData?.publicUrl) {
    throw new Error('Supabase upload succeeded but public URL could not be resolved.');
  }

  return {
    path: urlData.publicUrl,
    filename: objectPath,
    size: buffer.length,
  };
};

export const deleteFromSupabaseByUrl = async (fileUrl) => {
  if (!fileUrl || typeof fileUrl !== 'string' || !isSupabaseConfigured()) {
    return;
  }

  try {
    const supabaseUrl = process.env.SUPABASE_URL.trim().replace(/\/+$/, '');
    const bucket = getSupabaseStorageBucket();
    const publicPrefix = `${supabaseUrl}/storage/v1/object/public/${bucket}/`;

    if (!fileUrl.startsWith(publicPrefix)) return;

    const objectPath = decodeURIComponent(fileUrl.slice(publicPrefix.length).split('?')[0]);
    if (!objectPath) return;

    const supabase = getSupabaseClient();
    const { error } = await supabase.storage.from(bucket).remove([objectPath]);
    if (error) {
      console.warn('Supabase cleanup warning:', error.message || error);
    }
  } catch (err) {
    console.warn('Supabase cleanup warning:', err?.message || err);
  }
};
