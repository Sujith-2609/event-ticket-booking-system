import type { ErrorRequestHandler } from 'express';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const errors: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof ApiError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') {
    res
      .status(err.status)
      .json({ error: 'Submit a valid JSON body within 32 KB.' });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'The request could not be completed.' });
};
