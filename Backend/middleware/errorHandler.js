function notFound(_req, res) {
  res.status(404).json({
    success: false,
    message: 'Route not found.'
  });
}

function errorHandler(err, _req, res, _next) {
  const statusCode = Number(err.statusCode) || 500;
  const message = err.message || 'Internal server error.';

  res.status(statusCode).json({
    success: false,
    message
  });
}

module.exports = {
  notFound,
  errorHandler
};
