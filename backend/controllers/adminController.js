import { FAQ, Blog } from '../models/Content.js';
import User from '../models/User.js';
import { emitDataUpdate } from '../socket.js';
import { createNotification } from './notificationController.js';
import {
  resolveBlogImage,
  isDataUrlImage,
  parseBooleanFlag,
  findMatchingDoctorByAuthor,
  serializeBlog,
} from '../utils/blogUtils.js';
import { deleteFromSupabaseByUrl } from '../utils/supabaseStorage.js';

// FAQ Controllers
export const getFAQs = async (req, res) => {
  try {
    const faqs = await FAQ.find().sort({ sortOrder: 1, createdAt: -1 }).lean();
    res.json(faqs);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const createFAQ = async (req, res) => {
  try {
    const { question, answer } = req.body;
    if (!question || !answer) return res.status(400).json({ message: "Question and Answer are required" });
    const faq = await FAQ.create(req.body);
    emitDataUpdate('content', { resource: 'faqs' });
    res.status(201).json(faq);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

export const updateFAQ = async (req, res) => {
  try {
    const faq = await FAQ.findByIdAndUpdate(req.params.id, req.body, { new: true });
    emitDataUpdate('content', { resource: 'faqs' });
    res.json(faq);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

export const deleteFAQ = async (req, res) => {
  try {
    await FAQ.findByIdAndDelete(req.params.id);
    emitDataUpdate('content', { resource: 'faqs' });
    res.json({ message: "FAQ deleted" });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

// Blog Controllers
export const getBlogs = async (req, res) => {
  try {
    const [blogs, doctorUsers] = await Promise.all([
      Blog.find()
        .populate('authorId', 'fullName email role')
        .sort({ updatedAt: -1, createdAt: -1 })
        .lean(),
      User.find({ role: 'doctor' }).select('_id fullName').lean(),
    ]);

    const enriched = blogs.map((b) => {
      let nextBlog = b;
      if (b.authorRole !== 'doctor' && b.author) {
        const matchedDoc = findMatchingDoctorByAuthor(b.author, doctorUsers);
        if (matchedDoc) {
          nextBlog = {
            ...b,
            authorRole: 'doctor',
            authorId: b.authorId || matchedDoc,
          };
        }
      }
      return serializeBlog(nextBlog, req.user?._id);
    });

    res.json(enriched);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const createBlog = async (req, res) => {
  try {
    const { title, content, image, status, commentsEnabled } = req.body;
    if (!title || !content) return res.status(400).json({ message: "Title and Content are required" });

    const allowedAdminCreateStatuses = ['draft', 'published'];
    const resolvedStatus = allowedAdminCreateStatuses.includes(status) ? status : 'published';
    const uploadedImage = resolveBlogImage(req);
    if (!uploadedImage && isDataUrlImage(image)) {
      return res.status(400).json({ message: 'Base64 images cannot be stored in MongoDB. Upload an image file to Supabase Storage.' });
    }

    // Author is always auto-assigned from the authenticated admin account
    const blog = await Blog.create({
      title: title.trim(),
      content: content.trim(),
      author: req.user?.fullName || 'Admin',
      authorId: req.user?._id || null,
      authorRole: 'admin',
      status: resolvedStatus,
      publishedAt: resolvedStatus === 'published' ? new Date() : null,
      commentsEnabled: parseBooleanFlag(commentsEnabled, true),
      image: uploadedImage !== undefined ? uploadedImage : (image || ''),
      updatedAt: new Date(),
    });
    emitDataUpdate('content', { resource: 'blogs', id: blog._id });
    res.status(201).json(serializeBlog(blog.toObject(), req.user?._id));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

export const updateBlog = async (req, res) => {
  try {
    const { title, content, image, status, commentsEnabled, rejectionReason } = req.body;
    const existing = await Blog.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Blog not found' });

    if (title !== undefined) existing.title = title.trim();
    if (content !== undefined) existing.content = content.trim();
    if (commentsEnabled !== undefined) existing.commentsEnabled = parseBooleanFlag(commentsEnabled, true);

    const previousImage = existing.image;
    const uploadedImage = resolveBlogImage(req);
    if (!uploadedImage && isDataUrlImage(image)) {
      return res.status(400).json({ message: 'Base64 images cannot be stored in MongoDB. Upload an image file to Supabase Storage.' });
    }
    if (uploadedImage !== undefined) {
      existing.image = uploadedImage;
    } else if (image !== undefined) {
      existing.image = image;
    }

    if (status && ['draft', 'pending', 'approved', 'rejected', 'published'].includes(status)) {
      existing.status = status;
      if (status === 'published' && !existing.publishedAt) existing.publishedAt = new Date();
      if (status === 'rejected' && rejectionReason !== undefined) {
        existing.rejectionReason = rejectionReason;
      } else if (status !== 'rejected') {
        existing.rejectionReason = '';
      }
    }

    existing.updatedAt = new Date();
    await existing.save();

    if (previousImage && previousImage !== existing.image) {
      void deleteFromSupabaseByUrl(previousImage);
    }

    emitDataUpdate('content', { resource: 'blogs', id: req.params.id });
    res.json(serializeBlog(existing.toObject(), req.user?._id));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

export const updateBlogStatus = async (req, res) => {
  try {
    const { status, rejectionReason } = req.body;
    const allowedStatuses = ['approved', 'rejected', 'published', 'draft'];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid blog status transition' });
    }

    const blog = await Blog.findById(req.params.id);
    if (!blog) return res.status(404).json({ message: 'Blog not found' });

    blog.status = status;
    if (status === 'published') {
      blog.publishedAt = new Date();
      blog.rejectionReason = '';
    } else if (status === 'rejected') {
      blog.rejectionReason = typeof rejectionReason === 'string' ? rejectionReason.trim() : '';
    } else {
      blog.rejectionReason = '';
    }
    blog.updatedAt = new Date();
    await blog.save();

    // Notify doctor author on review outcome (matching either explicit authorId or doctor name)
    let targetDoctorId = blog.authorId && blog.authorRole === 'doctor' ? blog.authorId : null;
    if (!targetDoctorId && blog.author) {
      const doctorUsers = await User.find({ role: 'doctor' }).select('_id fullName').lean();
      const matchedDoc = findMatchingDoctorByAuthor(blog.author, doctorUsers);
      if (matchedDoc) {
        targetDoctorId = matchedDoc._id;
      }
    }

    if (targetDoctorId) {
      const notifConfig = {
        approved: {
          type: 'blog_approved',
          title: 'Article Approved',
          message: `Your article "${blog.title}" has been approved by Editorial Control.`,
        },
        published: {
          type: 'blog_published',
          title: 'Article Published',
          message: `Your article "${blog.title}" is now live in the Carenova Health Library.`,
        },
        rejected: {
          type: 'blog_rejected',
          title: 'Article Needs Revision',
          message: blog.rejectionReason
            ? `Your article "${blog.title}" was not approved: ${blog.rejectionReason}`
            : `Your article "${blog.title}" was returned by Editorial Control for revision.`,
        },
      };

      if (notifConfig[status]) {
        await createNotification({
          userId: targetDoctorId,
          ...notifConfig[status],
          meta: { blogId: blog._id },
        });
      }
    }

    emitDataUpdate('content', { resource: 'blogs', id: blog._id });
    res.json(serializeBlog(blog.toObject(), req.user?._id));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

export const deleteBlog = async (req, res) => {
  try {
    const blog = await Blog.findByIdAndDelete(req.params.id);
    if (blog?.image) {
      void deleteFromSupabaseByUrl(blog.image);
    }
    emitDataUpdate('content', { resource: 'blogs', id: req.params.id });
    res.json({ message: "Blog deleted" });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};
