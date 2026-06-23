import { Request, Response } from "express";
import { EmployeeService } from "./employee.service";
import { ApiResponse } from "core/utils/api-response.util";
import { asyncHandler } from "core/middleware/async-handler.middleware";

export class EmployeeController {
  constructor(private readonly employeeService: EmployeeService) {}

  private getParamAsString(value: string | string[] | undefined): string {
    return Array.isArray(value) ? value[0] : (value ?? "");
  }

  create = asyncHandler(async (req: Request, res: Response) => {
    const employee = await this.employeeService.createEmployee(
      req.tenantContext,
      req.body
    );
    return ApiResponse.created(res, employee, "Employee created successfully");
  });

  getMe = asyncHandler(async (req: Request, res: Response) => {
    const employee = await this.employeeService.getMyEmployee(
      req.tenantContext
    );
    return ApiResponse.ok(res, employee);
  });

  getById = asyncHandler(async (req: Request, res: Response) => {
    const id = this.getParamAsString(req.params.id);
    const employee = await this.employeeService.getEmployeeById(
      req.tenantContext,
      id
    );
    return ApiResponse.ok(res, employee);
  });

  list = asyncHandler(async (req: Request, res: Response) => {
    const query = (req.validatedQuery as any) ?? (req.query as any);
    const {
      page,
      limit,
      sortBy,
      sortOrder,
      search,
      ...filters
    } = query;

    const result = await this.employeeService.listEmployees(
      req.tenantContext,
      filters,
      { page, limit, sortBy, sortOrder, search }
    );

    return ApiResponse.paginated(
      res,
      result.data,
      result.pagination,
      "Employees retrieved successfully",
      result.stats
    );
  });

  update = asyncHandler(async (req: Request, res: Response) => {
    const id = this.getParamAsString(req.params.id);
    const employee = await this.employeeService.updateEmployee(
      req.tenantContext,
      id,
      req.body
    );
    return ApiResponse.ok(res, employee, "Employee updated successfully");
  });

  remove = asyncHandler(async (req: Request, res: Response) => {
    const id = this.getParamAsString(req.params.id);
    await this.employeeService.deleteEmployee(
      req.tenantContext,
      id
    );
    return ApiResponse.noContent(res);
  });

  getCount = asyncHandler(async (req: Request, res: Response) => {
    const count = await this.employeeService.getEmployeeCount(
      req.tenantContext
    );
    return ApiResponse.ok(res, { count });
  });
}
