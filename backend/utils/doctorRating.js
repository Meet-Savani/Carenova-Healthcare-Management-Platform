import mongoose from 'mongoose';
import Appointment from '../models/Appointment.js';
import Doctor from '../models/Doctor.js';
import Review from '../models/Review.js';

let syncPromise = null;
let hasCompletedInitialSync = false;

export const syncMissingReviewsFromAppointments = async () => {
  if (hasCompletedInitialSync) return;
  if (syncPromise) return syncPromise;

  syncPromise = (async () => {
    try {
      const ratedAppts = await Appointment.find({ rating: { $gte: 1, $lte: 5 } })
        .select('_id patientId doctorId rating review ratedAt updatedAt createdAt')
        .lean();

      if (ratedAppts.length === 0) {
        hasCompletedInitialSync = true;
        return;
      }

      const existingReviews = await Review.find({
        appointmentId: { $in: ratedAppts.map((a) => a._id) },
      })
        .select('appointmentId')
        .lean();

      const existingSet = new Set(existingReviews.map((r) => String(r.appointmentId)));
      const missing = ratedAppts.filter((a) => !existingSet.has(String(a._id)));

      if (missing.length > 0) {
        await Review.insertMany(
          missing.map((a) => ({
            appointmentId: a._id,
            patientId: a.patientId,
            doctorId: a.doctorId,
            rating: a.rating,
            review: typeof a.review === 'string' ? a.review.trim() : '',
            createdAt: a.ratedAt || a.updatedAt || a.createdAt || new Date(),
            updatedAt: a.ratedAt || a.updatedAt || new Date(),
          })),
          { ordered: false }
        ).catch(() => {});
      }
      hasCompletedInitialSync = true;
    } finally {
      syncPromise = null;
    }
  })();

  return syncPromise;
};

export const recalculateDoctorRating = async (doctorId) => {
  await syncMissingReviewsFromAppointments();

  const docObjectId = typeof doctorId === 'string'
    ? new mongoose.Types.ObjectId(doctorId)
    : doctorId;

  const stats = await Review.aggregate([
    { $match: { doctorId: docObjectId, rating: { $gte: 1, $lte: 5 } } },
    { $group: { _id: '$doctorId', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);

  const row = stats[0];
  const averageRating = row ? Math.round(row.avg * 10) / 10 : 0;
  const ratingCount = row ? row.count : 0;

  await Doctor.findByIdAndUpdate(doctorId, { averageRating, ratingCount });
  return { averageRating, ratingCount };
};

export const getDoctorRatingSummaryMap = async () => {
  await syncMissingReviewsFromAppointments();

  const stats = await Review.aggregate([
    { $match: { rating: { $gte: 1, $lte: 5 } } },
    { $group: { _id: '$doctorId', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);

  const map = new Map();
  let totalWeighted = 0;
  let totalCount = 0;

  for (const row of stats) {
    if (!row._id) continue;
    const avg = Math.round(row.avg * 10) / 10;
    const count = row.count || 0;
    map.set(String(row._id), { averageRating: avg, ratingCount: count });
    totalWeighted += (row.avg || 0) * count;
    totalCount += count;
  }

  return {
    map,
    hospitalAverageRating: totalCount > 0 ? Math.round((totalWeighted / totalCount) * 10) / 10 : 0,
    hospitalRatingCount: totalCount,
  };
};
