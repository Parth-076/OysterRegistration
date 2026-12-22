const AppError = require('../utils/AppError');

const notFoundHandler = (req, _res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
};

const errorHandler = (err, _req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let errors = err.errors || undefined;

  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyValue || {});
    if (fields.includes('eventId') && fields.includes('email')) {
      message = 'You have already registered for this event with this email address.';
    } else if (fields.includes('slug')) {
      message = 'An event with this slug already exists.';
    } else if (fields.includes('email')) {
      message = 'An account with this email already exists.';
    } else {
      message = `Duplicate value for ${fields.join(', ') || 'unique field'}`;
    }
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    const details = {};
    Object.values(err.errors).forEach((e) => {
      details[e.path] = e.message;
    });
    message = 'Validation failed';
    errors = details;
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token has expired';
  } else if (err.name === 'MulterError') {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'Uploaded file exceeds the maximum allowed size limit (25 MB).';
    } else {
      message = err.message;
    }
  }

  if (process.env.NODE_ENV === 'development' && statusCode === 500) {
    console.error(err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(errors ? { errors } : {}),
  });
};

module.exports = {
  notFoundHandler,
  errorHandler,
};
