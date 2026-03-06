"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeaveService = void 0;
const leave_model_1 = __importDefault(require("./leave.model"));
const employee_model_1 = __importDefault(require("../employee/employee.model"));
const attendance_model_1 = __importDefault(require("../attendence/attendance.model"));
const axios_1 = require("axios");
const AppError_1 = __importDefault(require("../../errors/AppError"));
class LeaveService {
    /* =============================
            APPLY LEAVE
       ============================= */
    static async applyLeave(payload, employeeId, createdBy) {
        var _a;
        const employee = await employee_model_1.default.findById(employeeId);
        if (!employee) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
        }
        const startDate = new Date(payload.startDate);
        const endDate = new Date(payload.endDate);
        if (startDate > endDate) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "End date must be after start date!");
        }
        // Calculate total days
        const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
        let totalDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
        if (payload.isHalfDay) {
            totalDays = 0.5;
        }
        // Check leave balance
        const leaveType = (_a = payload.leaveType) === null || _a === void 0 ? void 0 : _a.toLowerCase();
        if (employee.leaveBalance &&
            leaveType &&
            employee.leaveBalance[leaveType] !== undefined) {
            if (employee.leaveBalance[leaveType] < totalDays) {
                throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", `Insufficient ${payload.leaveType} leave balance! Available: ${employee.leaveBalance[leaveType]} days`);
            }
        }
        // Check for overlapping leaves
        const overlappingLeave = await leave_model_1.default.findOne({
            employee: employeeId,
            status: { $in: ["Pending", "Approved"] },
            $or: [
                { startDate: { $lte: endDate }, endDate: { $gte: startDate } },
            ],
        });
        if (overlappingLeave) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "You already have a leave request for these dates!");
        }
        const leave = await leave_model_1.default.create({
            ...payload,
            employee: employeeId,
            company: employee.company,
            branch: employee.branch,
            totalDays,
            createdBy,
        });
        return leave;
    }
    /* =============================
            GET ALL LEAVES
       ============================= */
    static async getAllLeaves(filter, query = { page: 1, limit: 10 }) {
        const page = query.page || 1;
        const limit = query.limit || 10;
        const skip = (page - 1) * limit;
        const leaves = await leave_model_1.default.find(filter)
            .select("-__v")
            .populate("employee", "employeeId firstName lastName email")
            .populate("company", "name code")
            .populate("approvedBy", "name email")
            .limit(limit)
            .skip(skip)
            .sort({ createdAt: -1 })
            .lean();
        const total = await leave_model_1.default.countDocuments(filter);
        return {
            leaves,
            total,
            page,
            totalPages: Math.ceil(total / limit),
        };
    }
    /* =============================
            GET LEAVE BY ID
       ============================= */
    static async getLeaveById(_id) {
        const leave = await leave_model_1.default.findById(_id)
            .select("-__v")
            .populate("employee", "employeeId firstName lastName email")
            .populate("company", "name code")
            .populate("approvedBy", "name email")
            .lean();
        if (!leave) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Leave not found!");
        }
        return leave;
    }
    /* =============================
            APPROVE LEAVE
       ============================= */
    static async approveLeave(_id, approvedBy) {
        const leave = await leave_model_1.default.findById(_id);
        if (!leave) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Leave not found!");
        }
        if (leave.status !== "Pending") {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", `Leave is already ${leave.status.toLowerCase()}!`);
        }
        // Deduct from leave balance
        const employee = await employee_model_1.default.findById(leave.employee);
        if (employee && employee.leaveBalance) {
            const leaveType = leave.leaveType.toLowerCase();
            if (employee.leaveBalance[leaveType] !== undefined) {
                employee.leaveBalance[leaveType] -= leave.totalDays;
                await employee.save();
            }
        }
        // Mark attendance as on-leave for the leave days
        const startDate = new Date(leave.startDate);
        const endDate = new Date(leave.endDate);
        for (let date = new Date(startDate); date <= endDate; date.setDate(date.getDate() + 1)) {
            const dateOnly = new Date(date);
            dateOnly.setHours(0, 0, 0, 0);
            await attendance_model_1.default.findOneAndUpdate({ employee: leave.employee, date: dateOnly }, {
                employee: leave.employee,
                company: leave.company,
                branch: leave.branch,
                date: dateOnly,
                status: "On-Leave",
                createdBy: approvedBy,
            }, { upsert: true, new: true });
        }
        leave.status = "Approved";
        leave.approvedBy = approvedBy;
        leave.approvedAt = new Date();
        await leave.save();
        return leave;
    }
    /* =============================
            REJECT LEAVE
       ============================= */
    static async rejectLeave(_id, rejectionReason, rejectedBy) {
        const leave = await leave_model_1.default.findById(_id);
        if (!leave) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Leave not found!");
        }
        if (leave.status !== "Pending") {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", `Leave is already ${leave.status.toLowerCase()}!`);
        }
        leave.status = "Rejected";
        leave.rejectionReason = rejectionReason;
        leave.approvedBy = rejectedBy;
        leave.approvedAt = new Date();
        await leave.save();
        return leave;
    }
    /* =============================
            CANCEL LEAVE
       ============================= */
    static async cancelLeave(_id, cancellationReason, cancelledBy) {
        const leave = await leave_model_1.default.findById(_id);
        if (!leave) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Leave not found!");
        }
        if (leave.status === "Cancelled") {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Leave is already cancelled!");
        }
        // If was approved, restore leave balance
        if (leave.status === "Approved") {
            const employee = await employee_model_1.default.findById(leave.employee);
            if (employee && employee.leaveBalance) {
                const leaveType = leave.leaveType.toLowerCase();
                if (employee.leaveBalance[leaveType] !== undefined) {
                    employee.leaveBalance[leaveType] += leave.totalDays;
                    await employee.save();
                }
            }
            // Remove attendance entries
            const startDate = new Date(leave.startDate);
            const endDate = new Date(leave.endDate);
            await attendance_model_1.default.deleteMany({
                employee: leave.employee,
                date: { $gte: startDate, $lte: endDate },
                status: "On-Leave",
            });
        }
        leave.status = "Cancelled";
        leave.cancelledBy = cancelledBy;
        leave.cancelledAt = new Date();
        leave.cancellationReason = cancellationReason;
        await leave.save();
        return leave;
    }
    /* =============================
            GET EMPLOYEE LEAVES
       ============================= */
    static async getEmployeeLeaves(employeeId, year) {
        const filter = { employee: employeeId };
        if (year) {
            filter.startDate = {
                $gte: new Date(year, 0, 1),
                $lte: new Date(year, 11, 31),
            };
        }
        const leaves = await leave_model_1.default.find(filter)
            .select("-__v")
            .sort({ startDate: -1 })
            .lean();
        return leaves;
    }
    /* =============================
            GET LEAVE BALANCE
       ============================= */
    static async getLeaveBalance(employeeId) {
        const employee = await employee_model_1.default.findById(employeeId).lean();
        if (!employee) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
        }
        return employee.leaveBalance || {
            casual: 12,
            sick: 12,
            earned: 15,
            unpaid: 0,
        };
    }
    /* =============================
            GET PENDING LEAVES COUNT
       ============================= */
    static async getPendingLeavesCount(companyId) {
        return await leave_model_1.default.countDocuments({
            company: companyId,
            status: "Pending",
        });
    }
    /* =============================
            GET LEAVE STATS
       ============================= */
    static async getLeaveStats(companyId, year) {
        const currentYear = year || new Date().getFullYear();
        const startOfYear = new Date(currentYear, 0, 1);
        const endOfYear = new Date(currentYear, 11, 31);
        const [total, pending, approved, rejected] = await Promise.all([
            leave_model_1.default.countDocuments({
                company: companyId,
                startDate: { $gte: startOfYear, $lte: endOfYear },
            }),
            leave_model_1.default.countDocuments({
                company: companyId,
                status: "Pending",
                startDate: { $gte: startOfYear, $lte: endOfYear },
            }),
            leave_model_1.default.countDocuments({
                company: companyId,
                status: "Approved",
                startDate: { $gte: startOfYear, $lte: endOfYear },
            }),
            leave_model_1.default.countDocuments({
                company: companyId,
                status: "Rejected",
                startDate: { $gte: startOfYear, $lte: endOfYear },
            }),
        ]);
        return { total, pending, approved, rejected, year: currentYear };
    }
}
exports.LeaveService = LeaveService;
