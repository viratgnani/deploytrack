const mongoose = require('mongoose');
const AppError = require('../utils/AppError');
const env = require('../config/env');

const notFound = (req, _res, next) => next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, _req, res, _next) => {
  let error = err;

  if (err instanceof mongoose.Error.CastError) {
    error = new AppError(`Invalid ${err.path}: ${err.value}`, 400);
  } else if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ path: e.path, message: e.message }));
    error = new AppError('Validation failed', 400, details);
  } else if (err && err.code === 11000) {
    const field = Object.keys(err.keyPattern || {}).filter((k) => k !== 'owner').join(', ') || 'field';
    error = new AppError(`Duplicate value for ${field}`, 409);
  } else if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    error = new AppError('Malformed JSON body', 400);
  }

  const statusCode = error.statusCode || 500;
  const body = { success: false, message: statusCode === 500 && env.nodeEnv === 'production' ? 'Internal server error' : error.message };
  if (error.details) body.details = error.details;
  if (statusCode === 500) console.error(err);
  res.status(statusCode).json(body);
};

module.exports = { notFound, errorHandler };
