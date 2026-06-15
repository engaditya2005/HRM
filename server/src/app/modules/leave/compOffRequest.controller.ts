import httpStatus from "http-status";
import { catchAsync } from "../../utils/catchAsync";
import { CompOffRequestService } from "./compOffRequest.service";
import sendResponse from "../../utils/sendResponse";

export class CompOffRequestController {
  static createRequest = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;
    const ctx = {
      userId: req.tenantContext?.userId || loggedInUser?._id,
      tenantId: req.tenantContext?.tenantId || loggedInUser?.company,
      role: req.tenantContext?.role || loggedInUser?.role,
      permissions: req.tenantContext?.permissions || [],
      accessibleDepartments: req.tenantContext?.accessibleDepartments || [],
      allDepartmentsAccess: req.tenantContext?.allDepartmentsAccess || false,
      isImpersonating: req.tenantContext?.isImpersonating || false,
    } as any;

    const request = await CompOffRequestService.createRequest(ctx, req.body);

    sendResponse(res, {
      statusCode: httpStatus.CREATED,
      success: true,
      message: "Comp-Off request submitted successfully",
      data: request,
    });
  });

  static listRequests = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;
    const ctx = {
      userId: req.tenantContext?.userId || loggedInUser?._id,
      tenantId: req.tenantContext?.tenantId || loggedInUser?.company,
      role: req.tenantContext?.role || loggedInUser?.role,
      permissions: req.tenantContext?.permissions || [],
      accessibleDepartments: req.tenantContext?.accessibleDepartments || [],
      allDepartmentsAccess: req.tenantContext?.allDepartmentsAccess || false,
      isImpersonating: req.tenantContext?.isImpersonating || false,
    } as any;

    const requests = await CompOffRequestService.listRequests(ctx, req.query);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Comp-Off requests fetched successfully",
      data: requests,
    });
  });

  static updateStatus = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;
    const ctx = {
      userId: req.tenantContext?.userId || loggedInUser?._id,
      tenantId: req.tenantContext?.tenantId || loggedInUser?.company,
      role: req.tenantContext?.role || loggedInUser?.role,
      permissions: req.tenantContext?.permissions || [],
      accessibleDepartments: req.tenantContext?.accessibleDepartments || [],
      allDepartmentsAccess: req.tenantContext?.allDepartmentsAccess || false,
      isImpersonating: req.tenantContext?.isImpersonating || false,
    } as any;

    const { id } = req.params;
    const requestId = Array.isArray(id) ? id[0] : id;

    const request = await CompOffRequestService.updateStatus(ctx, requestId, req.body);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: `Comp-Off request status updated to ${req.body.status}`,
      data: request,
    });
  });
}
