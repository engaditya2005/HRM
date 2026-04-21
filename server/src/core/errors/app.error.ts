/**
 * Base application error.
 * All custom errors extend this.
 * The global error handler checks `instanceof AppError` to decide
 * whether to expose the message to the client.
 */
export class AppError extends Error {
    public readonly statusCode: number;
    public readonly isOperational: boolean;
    public readonly code: string;
  
    constructor(
      message: string,
      statusCode: number,
      code: string,
      isOperational: boolean = true
    ) {
      super(message);
      this.statusCode = statusCode;
      this.code = code;
      this.isOperational = isOperational;
      Object.setPrototypeOf(this, new.target.prototype);
      Error.captureStackTrace(this, this.constructor);
    }
  }