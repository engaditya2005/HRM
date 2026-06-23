import { Response } from "express";

export interface IApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  errors?: unknown;
  pagination?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
  meta?: Record<string, unknown>;
  requestId?: string;
}

export class ApiResponse {
  static ok<T>(res: Response, data: T, message: string = "Success"): Response {
    const body: IApiResponse<T> = {
      success: true,
      message,
      data,
      requestId: res.req.requestId,
    };
    return res.status(200).json(body);
  }

  static created<T>(
    res: Response,
    data: T,
    message: string = "Resource created successfully"
  ): Response {
    const body: IApiResponse<T> = {
      success: true,
      message,
      data,
      requestId: res.req.requestId,
    };
    return res.status(201).json(body);
  }

  static paginated<T>(
    res: Response,
    data: T[],
    pagination: IApiResponse["pagination"],
    message: string = "Success",
    meta?: Record<string, unknown>
  ): Response {
    const body: IApiResponse<T[]> = {
      success: true,
      message,
      data,
      pagination,
      meta,
      requestId: res.req.requestId,
    };
    return res.status(200).json(body);
  }

  static noContent(res: Response): Response {
    return res.status(204).send();
  }

  static error(
    res: Response,
    statusCode: number,
    message: string,
    errors?: unknown,
    code?: string
  ): Response {
    const body: IApiResponse = {
      success: false,
      message,
      errors,
      meta: code ? { code } : undefined,
      requestId: res.req.requestId,
    };
    return res.status(statusCode).json(body);
  }
} 