import Chat from '../models/Chat.js';
import Message from '../models/Message.js';
import Appointment from '../models/Appointment.js';
import { getIO, emitDataUpdate } from '../socket.js';

export const getOrCreateChat = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    
    // Check if appointment exists and is approved or completed
    const appointment = await Appointment.findById(appointmentId).populate('doctorId').lean();
    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });
    if (!['approved', 'completed'].includes(appointment.status)) return res.status(403).json({ message: 'Chat is only enabled for approved or completed appointments' });

    // Check if chat already exists
    let chat = await Chat.findOne({ appointmentId })
      .populate('participants', 'fullName email role')
      .populate({
        path: 'appointmentId',
        populate: { path: 'doctorId', populate: { path: 'userId', select: 'fullName' } }
      })
      .lean();

    if (!chat) {
      // Create new chat
      const newChat = await Chat.create({
        appointmentId,
        participants: [appointment.patientId, appointment.doctorId.userId]
      });
      chat = await Chat.findById(newChat._id)
        .populate('participants', 'fullName email role')
        .populate({
          path: 'appointmentId',
          populate: { path: 'doctorId', populate: { path: 'userId', select: 'fullName' } }
        })
        .lean();
      emitDataUpdate('chats', { chatId: chat._id });
    }

    res.json(chat);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getMessages = async (req, res) => {
  try {
    const { chatId } = req.params;
    const messages = await Message.find({ chatId }).sort({ createdAt: 1 }).lean();
    res.json(messages);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getAllChats = async (req, res) => {
  try {
    const chats = await Chat.find()
      .populate('participants', 'fullName email role')
      .populate({
        path: 'appointmentId',
        populate: [
          { path: 'patientId', select: 'fullName' },
          { path: 'doctorId', populate: { path: 'userId', select: 'fullName' } }
        ]
      })
      .sort({ updatedAt: -1 })
      .lean();
    res.json(chats);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const sendMessage = async (req, res) => {
  try {
    const { chatId, message, type, fileUrl, fileName } = req.body;
    const newMessage = await Message.create({
      chatId,
      senderId: req.user._id,
      message,
      type: type || 'text',
      fileUrl,
      fileName
    });

    // Update last message in chat
    await Chat.findByIdAndUpdate(chatId, { 
      lastMessage: newMessage._id,
      updatedAt: Date.now() 
    });

    // Real-time Emit
    try {
      const io = getIO();
      io.to(chatId).emit('receive_message', newMessage);
    } catch (socketErr) {}
    emitDataUpdate('chats', { chatId });

    res.status(201).json(newMessage);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getUserChats = async (req, res) => {
  try {
    const chatsDocs = await Chat.find({ participants: req.user._id })
      .populate('participants', 'fullName profileImage role')
      .populate('lastMessage')
      .populate({
        path: 'appointmentId',
        populate: { path: 'doctorId', populate: { path: 'userId', select: 'fullName' } }
      })
      .sort({ updatedAt: -1 })
      .lean();

    const chatIds = chatsDocs.map((c) => c._id);
    const unreadAgg = chatIds.length
      ? await Message.aggregate([
          {
            $match: {
              chatId: { $in: chatIds },
              senderId: { $ne: req.user._id },
              read: false
            }
          },
          { $group: { _id: '$chatId', count: { $sum: 1 } } }
        ])
      : [];

    const unreadMap = new Map(unreadAgg.map((item) => [item._id.toString(), item.count]));
    const chats = chatsDocs.map((chat) => ({
      ...chat,
      unreadCount: unreadMap.get(chat._id.toString()) || 0
    }));
      
    res.json(chats);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const handleFileUpload = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }
    
    const type = (req.file.mimetype === 'application/pdf' || req.file.originalname.toLowerCase().endsWith('.pdf')) 
      ? 'pdf' 
      : req.file.mimetype.split('/')[0];

    const fileUrl = req.file.path;

    res.json({
      url: fileUrl,
      name: req.file.originalname,
      type: type
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const markMessagesAsRead = async (req, res) => {
  try {
    const { chatId } = req.params;
    await Message.updateMany(
      { chatId, senderId: { $ne: req.user._id }, read: false },
      { $set: { read: true } }
    );
    emitDataUpdate('chats', { chatId });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
