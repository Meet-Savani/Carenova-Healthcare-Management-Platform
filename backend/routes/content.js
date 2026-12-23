import express from 'express';
import mongoose from 'mongoose';
import { Service, Blog, FAQ } from '../models/Content.js';
import { protect, optionalProtect, authorize } from '../middleware/auth.js';
import upload from '../middleware/fileUpload.js';
import { getIO, emitDataUpdate } from '../socket.js';
import { getDoctorRatingSummaryMap } from '../utils/doctorRating.js';
import {
  resolveBlogImage,
  isDataUrlImage,
  parseBooleanFlag,
  formatDoctorAuthorName,
  buildDoctorAuthorFilter,
  isBlogOwnedByDoctor,
  serializeBlog,
} from '../utils/blogUtils.js';
import { deleteFromSupabaseByUrl } from '../utils/supabaseStorage.js';

const router = express.Router();

const PUBLISHED_FILTER = {
  $or: [{ status: 'published' }, { status: { $exists: false } }],
};

// Services
router.get('/services', async (req, res) => {
  try {
    const services = await Service.find().sort({ createdAt: 1 }).lean();
    res.json(services);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/services', protect, authorize('admin'), async (req, res) => {
  try {
    const service = await Service.create(req.body);
    emitDataUpdate('content', { resource: 'services' });
    res.status(201).json(service);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put('/services/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const service = await Service.findByIdAndUpdate(req.params.id, req.body, { new: true });
    emitDataUpdate('content', { resource: 'services' });
    res.json(service);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.delete('/services/:id', protect, authorize('admin'), async (req, res) => {
  try {
    await Service.findByIdAndDelete(req.params.id);
    emitDataUpdate('content', { resource: 'services' });
    res.json({ message: 'Service deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Doctor Blogs (create, edit own, submit for approval, view status)
router.get('/doctor/blogs', protect, authorize('doctor'), async (req, res) => {
  try {
    const blogs = await Blog.find(buildDoctorAuthorFilter(req.user))
      .sort({ updatedAt: -1, createdAt: -1 })
      .lean();
    res.json(blogs.map((b) => serializeBlog(b, req.user._id)));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/doctor/blogs', protect, authorize('doctor'), upload.single('image'), async (req, res) => {
  try {
    const { title, content, status, commentsEnabled, image } = req.body;
    if (!title || !content) {
      return res.status(400).json({ message: 'Title and Content are required' });
    }

    const resolvedStatus = status === 'pending' ? 'pending' : 'draft';
    const uploadedImage = resolveBlogImage(req);
    if (!uploadedImage && isDataUrlImage(image)) {
      return res.status(400).json({ message: 'Base64 images cannot be stored in MongoDB. Upload an image file to Supabase Storage.' });
    }

    const blog = await Blog.create({
      title: title.trim(),
      content: content.trim(),
      author: formatDoctorAuthorName(req.user.fullName),
      authorId: req.user._id,
      authorRole: 'doctor',
      status: resolvedStatus,
      commentsEnabled: parseBooleanFlag(commentsEnabled, true),
      image: uploadedImage !== undefined ? uploadedImage : (image || ''),
      updatedAt: new Date(),
    });

    emitDataUpdate('content', { resource: 'blogs', id: blog._id });
    res.status(201).json(serializeBlog(blog.toObject(), req.user._id));
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

router.put('/doctor/blogs/:id', protect, authorize('doctor'), upload.single('image'), async (req, res) => {
  try {
    const blog = await Blog.findById(req.params.id);
    if (!blog) return res.status(404).json({ message: 'Blog not found' });

    if (!isBlogOwnedByDoctor(blog, req.user)) {
      return res.status(403).json({ message: 'You can only edit your own blogs' });
    }

    // Backfill authorship link if matched via legacy doctor name
    if (!blog.authorId) {
      blog.authorId = req.user._id;
      blog.authorRole = 'doctor';
    }

    const { title, content, status, commentsEnabled, image } = req.body;
    if (title !== undefined) blog.title = title.trim();
    if (content !== undefined) blog.content = content.trim();
    if (commentsEnabled !== undefined) {
      blog.commentsEnabled = parseBooleanFlag(commentsEnabled, true);
    }

    const previousImage = blog.image;
    const uploadedImage = resolveBlogImage(req);
    if (!uploadedImage && isDataUrlImage(image)) {
      return res.status(400).json({ message: 'Base64 images cannot be stored in MongoDB. Upload an image file to Supabase Storage.' });
    }
    if (uploadedImage !== undefined) {
      blog.image = uploadedImage;
    } else if (image !== undefined) {
      blog.image = image;
    }

    if (status === 'pending') {
      blog.status = 'pending';
      blog.rejectionReason = '';
    } else if (status === 'draft') {
      blog.status = 'draft';
    }

    blog.updatedAt = new Date();
    await blog.save();

    if (previousImage && previousImage !== blog.image) {
      void deleteFromSupabaseByUrl(previousImage);
    }

    emitDataUpdate('content', { resource: 'blogs', id: blog._id });
    res.json(serializeBlog(blog.toObject(), req.user._id));
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

router.patch('/doctor/blogs/:id/submit', protect, authorize('doctor'), async (req, res) => {
  try {
    const blog = await Blog.findById(req.params.id);
    if (!blog) return res.status(404).json({ message: 'Blog not found' });

    if (!isBlogOwnedByDoctor(blog, req.user)) {
      return res.status(403).json({ message: 'You can only submit your own blogs' });
    }

    if (!blog.authorId) {
      blog.authorId = req.user._id;
      blog.authorRole = 'doctor';
    }

    if (blog.status === 'published') {
      return res.status(400).json({ message: 'Blog is already published' });
    }

    blog.status = 'pending';
    blog.rejectionReason = '';
    blog.updatedAt = new Date();
    await blog.save();

    if (previousImage && previousImage !== blog.image) {
      void deleteFromSupabaseByUrl(previousImage);
    }

    emitDataUpdate('content', { resource: 'blogs', id: blog._id });
    res.json(serializeBlog(blog.toObject(), req.user._id));
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Public & Patient Blogs (only published articles)
router.get('/blogs', optionalProtect, async (req, res) => {
  try {
    const query = { ...PUBLISHED_FILTER };
    if (req.query.bookmarked === 'true' && req.user) {
      query.bookmarks = req.user._id;
    }

    const blogs = await Blog.find(query)
      .sort({ publishedAt: -1, createdAt: -1 })
      .lean();
    res.json(blogs.map((b) => serializeBlog(b, req.user?._id)));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/blogs/:id', optionalProtect, async (req, res) => {
  try {
    const blog = await Blog.findById(req.params.id).lean();
    if (!blog) return res.status(404).json({ message: 'Blog not found' });

    const effectiveStatus = blog.status || 'published';
    const isAdmin = req.user?.role === 'admin';
    const isOwnerDoctor =
      req.user?.role === 'doctor' && isBlogOwnedByDoctor(blog, req.user);

    if (effectiveStatus !== 'published' && !isAdmin && !isOwnerDoctor) {
      return res.status(404).json({ message: 'Blog not found' });
    }

    res.json(serializeBlog(blog, req.user?._id));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/blogs/:id/like', protect, async (req, res) => {
  try {
    const blog = await Blog.findById(req.params.id);
    if (!blog || (blog.status && blog.status !== 'published')) {
      return res.status(404).json({ message: 'Blog not found' });
    }

    const uid = req.user._id.toString();
    const index = blog.likes.findIndex((id) => id.toString() === uid);
    if (index >= 0) {
      blog.likes.splice(index, 1);
    } else {
      blog.likes.push(req.user._id);
    }
    await blog.save();

    emitDataUpdate('content', { resource: 'blogs', id: blog._id });
    res.json({
      likesCount: blog.likes.length,
      isLiked: index < 0,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/blogs/:id/bookmark', protect, async (req, res) => {
  try {
    const blog = await Blog.findById(req.params.id);
    if (!blog || (blog.status && blog.status !== 'published')) {
      return res.status(404).json({ message: 'Blog not found' });
    }

    const uid = req.user._id.toString();
    const index = blog.bookmarks.findIndex((id) => id.toString() === uid);
    if (index >= 0) {
      blog.bookmarks.splice(index, 1);
    } else {
      blog.bookmarks.push(req.user._id);
    }
    await blog.save();

    emitDataUpdate('content', { resource: 'blogs', id: blog._id });
    res.json({
      bookmarksCount: blog.bookmarks.length,
      isBookmarked: index < 0,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/blogs/:id/comments', optionalProtect, async (req, res) => {
  try {
    const { name, text, userId } = req.body;
    const trimmedText = typeof text === 'string' ? text.trim() : '';
    if (!trimmedText) {
      return res.status(400).json({ message: 'Comment text is required' });
    }

    const blog = await Blog.findById(req.params.id);
    if (!blog || (blog.status && blog.status !== 'published')) {
      return res.status(404).json({ message: 'Blog not found' });
    }

    if (blog.commentsEnabled === false) {
      return res.status(403).json({ message: 'Comments are disabled for this article' });
    }

    const newComment = {
      user: req.user?._id || userId || null,
      name: req.user?.fullName || name || 'Guest User',
      text: trimmedText,
      createdAt: new Date(),
    };

    blog.comments.unshift(newComment);
    await blog.save();

    try {
      const io = getIO();
      io.to(`blog_${req.params.id}`).emit('blog_comment_added', {
        blogId: req.params.id,
        comment: newComment,
      });
    } catch {
      // Ignore socket broadcast errors
    }

    emitDataUpdate('content', { resource: 'blogs', id: req.params.id });
    res.status(201).json(newComment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// FAQ
router.get('/faq', async (req, res) => {
  try {
    const faqs = await FAQ.find().sort('sortOrder').lean();
    res.json(faqs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/faqs', protect, authorize('admin'), async (req, res) => {
  try {
    const faq = await FAQ.create(req.body);
    emitDataUpdate('content', { resource: 'faqs' });
    res.status(201).json(faq);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put('/faqs/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const faq = await FAQ.findByIdAndUpdate(req.params.id, req.body, { new: true });
    emitDataUpdate('content', { resource: 'faqs' });
    res.json(faq);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.delete('/faqs/:id', protect, authorize('admin'), async (req, res) => {
  try {
    await FAQ.findByIdAndDelete(req.params.id);
    emitDataUpdate('content', { resource: 'faqs' });
    res.json({ message: 'FAQ deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Public Stats
router.get('/stats', async (req, res) => {
  try {
    const [doctors, patients, completedAppointments, services, blogs, faqs, ratingSummary] = await Promise.all([
      mongoose.model('Doctor').countDocuments(),
      mongoose.model('User').countDocuments({ role: 'patient' }),
      mongoose.model('Appointment').countDocuments({ status: 'completed' }),
      Service.countDocuments(),
      Blog.countDocuments(PUBLISHED_FILTER),
      FAQ.countDocuments(),
      getDoctorRatingSummaryMap(),
    ]);
    res.json({
      doctors,
      patients,
      completedAppointments,
      services,
      blogs,
      faqs,
      averageRating: ratingSummary.hospitalAverageRating,
      ratingCount: ratingSummary.hospitalRatingCount,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
