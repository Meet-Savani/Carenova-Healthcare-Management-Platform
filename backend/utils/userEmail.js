import User from '../models/User.js';
import Doctor from '../models/Doctor.js';
import { deleteFromSupabaseByUrl } from './supabaseStorage.js';

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const normalizeEmail = (email) =>
  typeof email === 'string' ? email.trim().toLowerCase() : '';

/**
 * Finds an existing user matching the email (case-insensitive).
 * If the matched user is a doctor whose Doctor profile was deleted directly
 * from the database (orphaned user), removes that orphan and its Supabase photo
 * so the email can be reused cleanly.
 *
 * Returns the active User document if one exists, or null if the email is free.
 */
export const findActiveUserByEmail = async (email) => {
  const normalized = normalizeEmail(email);
  if (!normalized) return null;

  const existing = await User.findOne({
    email: { $regex: new RegExp(`^${escapeRegex(normalized)}$`, 'i') },
  });

  if (!existing) return null;

  if (existing.role === 'doctor') {
    const doctorProfile = await Doctor.findOne({ userId: existing._id }).select('_id').lean();
    if (!doctorProfile) {
      if (existing.avatarUrl) {
        await deleteFromSupabaseByUrl(existing.avatarUrl);
      }
      await User.findByIdAndDelete(existing._id);
      return null;
    }
  }

  return existing;
};
