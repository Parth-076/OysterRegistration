const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const AppError = require('../utils/AppError');

const protect = async (req, _res, next) => {
  try {
    const authHeader = req.headers.authorization;
    let token = null;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    }

    if (!token) {
      return next(new AppError('Authentication required. Please log in.', 401));
    }

    if (!process.env.JWT_SECRET) {
      return next(new AppError('JWT_SECRET is not configured on the server', 500));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const admin = await Admin.findById(decoded.id);

    if (!admin) {
      return next(new AppError('Admin account no longer exists.', 401));
    }

    req.admin = admin;
    next();
  } catch (err) {
    next(err);
  }
};

const requireAdminRole = (...roles) => {
  return (req, _res, next) => {
    if (!req.admin || !roles.includes(req.admin.role)) {
      return next(new AppError('You do not have permission to perform this action.', 403));
    }
    next();
  };
};

module.exports = {
  protect,
  requireAdminRole,
};
