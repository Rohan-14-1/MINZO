export const notFound = (req, res, next) => {
  const error = new Error(`Route not found: ${req.originalUrl}`);
  res.status(404);
  next(error);
};

export const errorHandler = (err, req, res, next) => {
  let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  let message = err.message || 'Internal Server Error';

  // PostgreSQL error codes
  if (err.code === '22P02') {
    statusCode = 400;
    message = 'Invalid resource identifier.';
  } else if (err.code === '23505') {
    statusCode = 409;
    message = 'A record with this unique value already exists.';
  } else if (err.code === '23514' || err.code === '23502') {
    statusCode = 400;
    message = 'Invalid or missing required field.';
  }

  res.status(statusCode).json({
    message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};
