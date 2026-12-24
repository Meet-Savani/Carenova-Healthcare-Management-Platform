import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Doctor from '../models/Doctor.js';
import Appointment from '../models/Appointment.js';
import { emitDataUpdate } from '../socket.js';
import { autoCompleteExpiredAppointments } from '../utils/autoCompleteAppointments.js';
import { AUTH_COOKIE_NAME } from '../middleware/auth.js';
import { isStrongPassword, PASSWORD_REQUIREMENTS_MESSAGE } from '../utils/passwordValidation.js';
import { deleteFromSupabaseByUrl } from '../utils/supabaseStorage.js';
import { normalizeEmail, findActiveUserByEmail } from '../utils/userEmail.js';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

const getAuthCookieOptions = () => {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: ONE_DAY_MS,
    path: '/',
  };
};

const setAuthCookie = (res, token) => {
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
};

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '1d' });
};

export const registerUser = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const decoded = jwt.verify(authHeader.split(' ')[1], process.env.JWT_SECRET);
        const caller = await User.findById(decoded.id).select('role').lean();
        if (caller?.role === 'admin') {
          return res.status(403).json({
            message: 'Admins cannot register patients. Patients register directly.'
          });
        }
      } catch {
        // Ignore invalid/expired token on public registration endpoint
      }
    }

    const { fullName, email, password, role } = req.body;
    if (role && role !== 'patient') {
      return res.status(403).json({
        message: 'Direct registration is restricted to patients only. Only admins can register doctors.'
      });
    }

    if (!isStrongPassword(password)) {
      return res.status(400).json({ message: PASSWORD_REQUIREMENTS_MESSAGE });
    }

    const normalizedEmail = normalizeEmail(email);
    const userExists = await findActiveUserByEmail(normalizedEmail);

    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const avatarUrl = req.file?.path || '';

    const user = await User.create({ 
      fullName: typeof fullName === 'string' ? fullName.trim() : fullName, 
      email: normalizedEmail, 
      password, 
      role: 'patient',
      avatarUrl 
    });

    emitDataUpdate('users', { userId: user._id, role: user.role });

    const token = generateToken(user._id);
    setAuthCookie(res, token);

    res.status(201).json({
      _id: user._id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      avatarUrl: user.avatarUrl,
      healthMetrics: {
        bloodPressure: user.healthMetrics?.bloodPressure && user.healthMetrics.bloodPressure !== '0/0' ? user.healthMetrics.bloodPressure : null,
        heartRate: user.healthMetrics?.heartRate > 0 ? user.healthMetrics.heartRate : null,
        glucose: user.healthMetrics?.glucose > 0 ? user.healthMetrics.glucose : null,
        temperature: user.healthMetrics?.temperature > 0 ? user.healthMetrics.temperature : null,
      },
      token,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(400).json({ message: 'User already exists' });
    }
    res.status(500).json({ message: error.message });
  }
};

export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
    const trimmedEmail = typeof email === 'string' ? email.trim() : '';
    const normalizedEmail = trimmedEmail.toLowerCase();
    const user =
      (await User.findOne({ email: normalizedEmail })) ||
      (trimmedEmail !== normalizedEmail ? await User.findOne({ email: trimmedEmail }) : null);

    if (user && (await user.comparePassword(password))) {
      const token = generateToken(user._id);
      setAuthCookie(res, token);

      res.json({
        _id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        avatarUrl: user.avatarUrl,
        phone: user.phone,
        age: user.age,
        mustChangePassword: user.mustChangePassword,
        healthMetrics: {
          bloodPressure: user.healthMetrics?.bloodPressure && user.healthMetrics.bloodPressure !== '0/0' ? user.healthMetrics.bloodPressure : null,
          heartRate: user.healthMetrics?.heartRate > 0 ? user.healthMetrics.heartRate : null,
          glucose: user.healthMetrics?.glucose > 0 ? user.healthMetrics.glucose : null,
          temperature: user.healthMetrics?.temperature > 0 ? user.healthMetrics.temperature : null,
        },
        token,
      });
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getMe = async (req, res) => {
  res.json(req.user);
};

export const logoutUser = async (req, res) => {
  const { maxAge, ...clearOpts } = getAuthCookieOptions();
  res.clearCookie(AUTH_COOKIE_NAME, clearOpts);
  res.json({ message: 'Logged out successfully' });
};

export const updateProfile = async (req, res) => {
  try {
    const { fullName, phone } = req.body;
    const user = await User.findById(req.user._id);

    if (user) {
      user.fullName = fullName || user.fullName;
      user.phone = phone || user.phone;
      if (req.body.age !== undefined) user.age = req.body.age;
      const updatedUser = await user.save();
      emitDataUpdate('users', { userId: updatedUser._id, role: updatedUser.role });
      res.json({
        _id: updatedUser._id,
        fullName: updatedUser.fullName,
        email: updatedUser.email,
        role: updatedUser.role,
        avatarUrl: updatedUser.avatarUrl,
        phone: updatedUser.phone,
        age: updatedUser.age,
      });
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const uploadAvatar = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const finalPath = req.file.path;
    const previousAvatar = user.avatarUrl;

    user.avatarUrl = finalPath;
    await user.save();

    if (previousAvatar && previousAvatar !== finalPath) {
      void deleteFromSupabaseByUrl(previousAvatar);
    }

    // If user is a doctor, also update Doctor model
    if (user.role === 'doctor') {
      const { default: Doctor } = await import('../models/Doctor.js');
      await Doctor.findOneAndUpdate({ userId: user._id }, { profileImage: finalPath });
      emitDataUpdate('doctors', { userId: user._id });
    }

    emitDataUpdate('users', { userId: user._id, role: user.role });

    res.json({
      _id: user._id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      avatarUrl: user.avatarUrl,
      phone: user.phone,
      age: user.age,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getPatients = async (req, res) => {
  try {
    const patients = await User.find({ role: 'patient' })
      .select('-password -healthMetrics.history')
      .sort({ createdAt: -1 })
      .lean();
    res.json(patients);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const doctor = await Doctor.findOne({ userId: user._id });
    const imageUrls = [...new Set([user.avatarUrl, doctor?.profileImage].filter(Boolean))];

    await User.findByIdAndDelete(user._id);
    if (doctor) {
      await Doctor.findByIdAndDelete(doctor._id);
    }

    if (imageUrls.length > 0) {
      await Promise.all(imageUrls.map((url) => deleteFromSupabaseByUrl(url)));
    }

    emitDataUpdate('users', { userId: String(user._id), role: user.role });
    if (doctor) {
      emitDataUpdate('doctors', { doctorId: doctor._id, userId: user._id });
    }

    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const adminUpdateUser = async (req, res) => {
  try {
    const { fullName, phone } = req.body;
    const updates = {};
    if (fullName !== undefined) updates.fullName = fullName;
    if (phone !== undefined) updates.phone = phone;

    const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true }).select('-password');

    if (!user) return res.status(404).json({ message: 'User not found' });
    emitDataUpdate('users', { userId: user._id, role: user.role });
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const changePassword = async (req, res) => {
  try {
    const { newPassword } = req.body;
    if (!isStrongPassword(newPassword)) {
      return res.status(400).json({ message: PASSWORD_REQUIREMENTS_MESSAGE });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (await user.comparePassword(newPassword)) {
      return res.status(400).json({ message: 'New password must be different from the old password' });
    }

    user.password = newPassword;
    user.mustChangePassword = false;
    await user.save();

    res.json({
      message: 'Password changed successfully',
      user: {
        _id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        avatarUrl: user.avatarUrl,
        phone: user.phone,
        age: user.age,
        mustChangePassword: false,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updatePatientVitals = async (req, res) => {
  try {
    const { bloodPressure, heartRate, glucose, temperature } = req.body;
    const patient = await User.findById(req.params.id);

    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    if (req.user?.role !== 'doctor') {
      return res.status(403).json({ message: 'Only assigned doctors can add or update patient vitals.' });
    }

    await autoCompleteExpiredAppointments();
    const doctor = await Doctor.findOne({ userId: req.user._id }).select('_id').lean();
    if (!doctor) {
      return res.status(403).json({ message: 'Vitals can only be assigned after the appointment is completed.' });
    }
    const appointmentQuery = {
      doctorId: doctor._id,
      patientId: patient._id,
      status: 'completed'
    };
    if (req.body.appointmentId) {
      appointmentQuery._id = req.body.appointmentId;
    }
    const allowedAppointment = await Appointment.findOne(appointmentQuery).sort({ createdAt: -1 });
    if (!allowedAppointment) {
      return res.status(403).json({ message: 'Vitals can only be assigned by the doctor after the appointment is completed.' });
    }

    const VITALS_UPDATE_WINDOW_MS = 24 * 60 * 60 * 1000;
    if (allowedAppointment.vitals?.assignedAt) {
      const assignedMs = new Date(allowedAppointment.vitals.assignedAt).getTime();
      if (!Number.isNaN(assignedMs) && Date.now() - assignedMs > VITALS_UPDATE_WINDOW_MS) {
        return res.status(403).json({
          message: 'Vitals can only be updated within 24 hours of assignment until the next completed appointment.'
        });
      }
    }

    // Parse provided vitals cleanly (keep null for unassigned/empty values, never dummy 0/0)
    const isValidNum = (val) => val !== null && val !== undefined && val !== "" && !isNaN(Number(val)) && Number(val) > 0;
    const trimmedBp = typeof bloodPressure === 'string' ? bloodPressure.trim() : '';
    const prevBp = patient.healthMetrics?.bloodPressure && patient.healthMetrics.bloodPressure !== '0/0'
      ? patient.healthMetrics.bloodPressure
      : null;
    const prevHr = patient.healthMetrics?.heartRate > 0 ? patient.healthMetrics.heartRate : null;
    const prevGlucose = patient.healthMetrics?.glucose > 0 ? patient.healthMetrics.glucose : null;
    const prevTemp = patient.healthMetrics?.temperature > 0 ? patient.healthMetrics.temperature : null;

    const nextBp = trimmedBp && trimmedBp !== '0/0' ? trimmedBp : (bloodPressure === undefined ? prevBp : null);
    const nextHr = isValidNum(heartRate) ? Number(heartRate) : (heartRate === undefined ? prevHr : null);
    const nextGlucose = isValidNum(glucose) ? Number(glucose) : (glucose === undefined ? prevGlucose : null);
    const nextTemp = isValidNum(temperature) ? Number(temperature) : (temperature === undefined ? prevTemp : null);

    if (!nextBp && nextHr === null && nextGlucose === null && nextTemp === null) {
      return res.status(400).json({ message: 'Please enter at least one vital sign measurement.' });
    }

    const now = new Date();
    const assignedAt = allowedAppointment.vitals?.assignedAt || now;
    const isUpdate = Boolean(allowedAppointment.vitals?.assignedAt);

    allowedAppointment.vitals = {
      bloodPressure: nextBp,
      heartRate: nextHr,
      glucose: nextGlucose,
      temperature: nextTemp,
      assignedAt,
      updatedAt: now,
      updatedByDoctorId: doctor._id,
    };
    allowedAppointment.updatedAt = now;

    patient.healthMetrics.bloodPressure = nextBp;
    patient.healthMetrics.heartRate = nextHr;
    patient.healthMetrics.glucose = nextGlucose;
    patient.healthMetrics.temperature = nextTemp;

    const historyArr = patient.healthMetrics.history || [];
    const existingHistoryIdx = isUpdate
      ? historyArr.findIndex((h) => h.appointmentId && String(h.appointmentId) === String(allowedAppointment._id))
      : -1;

    if (existingHistoryIdx >= 0) {
      historyArr[existingHistoryIdx].bloodPressure = nextBp;
      historyArr[existingHistoryIdx].heartRate = nextHr;
      historyArr[existingHistoryIdx].glucose = nextGlucose;
      historyArr[existingHistoryIdx].temperature = nextTemp;
      historyArr[existingHistoryIdx].doctorId = doctor._id;
      historyArr[existingHistoryIdx].timestamp = now;
    } else {
      historyArr.push({
        bloodPressure: nextBp,
        heartRate: nextHr,
        glucose: nextGlucose,
        temperature: nextTemp,
        appointmentId: allowedAppointment._id,
        doctorId: doctor._id,
        timestamp: now,
      });
    }
    patient.healthMetrics.history = historyArr;

    await Promise.all([allowedAppointment.save(), patient.save()]);

    // Real-time Update across all panels
    emitDataUpdate('vitals', { patientId: patient._id.toString(), appointmentId: allowedAppointment._id.toString() });
    emitDataUpdate('appointments', { patientId: patient._id.toString(), appointmentId: allowedAppointment._id.toString() });

    res.json({
      message: isUpdate ? 'Vitals updated successfully' : 'Vitals assigned successfully',
      healthMetrics: patient.healthMetrics,
      appointmentVitals: allowedAppointment.vitals,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
