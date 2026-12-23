export const resolveBlogImage = (req) => {
  if (!req.file) return undefined;
  return req.file.path;
};

export const isDataUrlImage = (value) =>
  typeof value === 'string' && /^\s*data:/i.test(value);

export const parseBooleanFlag = (value, fallback = true) => {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'false' || normalized === '0' || normalized === 'no') return false;
    if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true;
  }
  return Boolean(value);
};

const stripDoctorPrefix = (name) =>
  typeof name === 'string' ? name.replace(/^dr\.?\s+/i, '').trim() : '';

export const formatDoctorAuthorName = (fullName) => {
  const name = typeof fullName === 'string' ? fullName.trim() : '';
  if (!name) return 'Carenova Specialist';
  return /^dr\.?\s+/i.test(name) ? name : `Dr. ${name}`;
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildDoctorNameRegex = (fullName) => {
  const baseName = stripDoctorPrefix(fullName);
  if (!baseName) return null;
  return new RegExp(`^\\s*(?:dr\\.?\\s+)?${escapeRegex(baseName)}\\s*$`, 'i');
};

export const buildDoctorAuthorFilter = (user) => {
  if (!user?._id) return { _id: null };
  const nameRegex = buildDoctorNameRegex(user.fullName);
  if (!nameRegex) return { authorId: user._id };
  return {
    $or: [
      { authorId: user._id },
      { author: nameRegex },
    ],
  };
};

export const isBlogOwnedByDoctor = (blog, user) => {
  if (!blog || !user?._id) return false;
  if (blog.authorId && String(blog.authorId) === String(user._id)) {
    return true;
  }
  const nameRegex = buildDoctorNameRegex(user.fullName);
  return Boolean(nameRegex && blog.author && nameRegex.test(blog.author));
};

export const findMatchingDoctorByAuthor = (authorName, doctors = []) => {
  const normalizedAuthor = stripDoctorPrefix(authorName).toLowerCase();
  if (!normalizedAuthor) return null;
  return (
    doctors.find(
      (doc) => stripDoctorPrefix(doc.fullName).toLowerCase() === normalizedAuthor
    ) || null
  );
};

export const serializeBlog = (blog, userId = null) => {
  const likesArr = Array.isArray(blog.likes) ? blog.likes : [];
  const bookmarksArr = Array.isArray(blog.bookmarks) ? blog.bookmarks : [];
  const commentsArr = Array.isArray(blog.comments) ? blog.comments : [];
  const uid = userId ? String(userId) : null;

  return {
    ...blog,
    status: blog.status || 'published',
    commentsEnabled: blog.commentsEnabled !== false,
    likesCount: likesArr.length,
    bookmarksCount: bookmarksArr.length,
    commentsCount: commentsArr.length,
    isLiked: uid ? likesArr.some((id) => String(id) === uid) : false,
    isBookmarked: uid ? bookmarksArr.some((id) => String(id) === uid) : false,
  };
};
