class AppError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

function sendOk(res, data = {}, statusCode = 200) {
  res.status(statusCode).json({
    success: true,
    ...data
  });
}

module.exports = {
  AppError,
  sendOk
};
