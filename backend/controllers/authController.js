const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const AppError = require('../utils/AppError');

const signToken = (adminId) => {
  if (!process.env.JWT_SECRET) {
    throw new AppError('JWT_SECRET is not configured on the server', 500);
  }
  return jwt.sign({ id: adminId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return next(new AppError('Please provide both email and password.', 400));
    }

    const admin = await Admin.findOne({ email: String(email).toLowerCase().trim() }).select('+password');

    if (!admin || !(await admin.comparePassword(String(password)))) {
      return next(new AppError('Invalid email or password.', 401));
    }

    const token = signToken(admin._id);

    res.status(200).json({
      success: true,
      message: 'Logged in successfully.',
      data: {
        token,
        admin: {
          _id: admin._id,
          name: admin.name,
          email: admin.email,
          role: admin.role,
          createdAt: admin.createdAt,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

const getMe = async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      admin: req.admin,
    },
  });
};

const updateSettings = async (req, res, next) => {
  try {
    const { name, currentPassword, newPassword } = req.body;
    const admin = await Admin.findById(req.admin._id).select('+password');

    if (!admin) {
      return next(new AppError('Admin account not found.', 404));
    }

    if (name && String(name).trim()) {
      admin.name = String(name).trim();
    }

    if (newPassword) {
      if (!currentPassword) {
        return next(new AppError('Current password is required to set a new password.', 400));
      }
      const matches = await admin.comparePassword(String(currentPassword));
      if (!matches) {
        return next(new AppError('Current password is incorrect.', 401));
      }
      if (String(newPassword).length < 8) {
        return next(new AppError('New password must be at least 8 characters.', 400));
      }
      admin.password = String(newPassword);
    }

    await admin.save();

    res.status(200).json({
      success: true,
      message: 'Account settings updated successfully.',
      data: {
        admin: {
          _id: admin._id,
          name: admin.name,
          email: admin.email,
          role: admin.role,
          createdAt: admin.createdAt,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  login,
  getMe,
  updateSettings,
};
