const AppError = require('../utils/AppError');
const { uploadBufferToCloudinary } = require('../services/cloudinaryService');

const uploadEventBanner = async (req, res, next) => {
  try {
    if (!req.file) {
      return next(new AppError('Please attach an image file to upload.', 400));
    }

    const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
      folder: 'club-registration/banners',
      originalName: req.file.originalname,
      resourceType: 'image',
    });

    res.status(200).json({
      success: true,
      message: 'Banner uploaded successfully.',
      data: uploaded,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  uploadEventBanner,
};
