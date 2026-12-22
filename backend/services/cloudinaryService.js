const path = require('path');
const { cloudinary, configureCloudinary, isCloudinaryConfigured } = require('../config/cloudinary');
const AppError = require('../utils/AppError');

const uploadBufferToCloudinary = (buffer, options = {}) => {
  if (!isCloudinaryConfigured()) {
    if (process.env.NODE_ENV === 'test') {
      const fakeId = `test_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      return Promise.resolve({
        url: `https://res.cloudinary.com/test-cloud/raw/upload/${fakeId}/${encodeURIComponent(
          options.originalName || 'file'
        )}`,
        publicId: fakeId,
      });
    }
    throw new AppError(
      'Cloudinary credentials are not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in backend/.env.',
      500
    );
  }

  configureCloudinary();

  const ext = path.extname(options.originalName || '').toLowerCase();
  const isImage = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext);

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: options.folder || 'club-registration',
        resource_type: options.resourceType || (isImage ? 'image' : 'raw'),
        use_filename: true,
        unique_filename: true,
      },
      (error, result) => {
        if (error) {
          return reject(new AppError(`Cloudinary upload failed: ${error.message}`, 502));
        }
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );

    stream.end(buffer);
  });
};

const deleteFromCloudinary = async (publicId, resourceType = 'image') => {
  if (!publicId || !isCloudinaryConfigured()) return;
  configureCloudinary();
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
  } catch {
    // Non-fatal cleanup failure
  }
};

module.exports = {
  uploadBufferToCloudinary,
  deleteFromCloudinary,
};
