"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeaveService = void 0;
const leave_model_1 = __importDefault(require("./leave.model"));
const leaveType_model_1 = __importDefault(require("./leaveType.model"));
const employeeLeaveBalance_model_1 = __importDefault(require("./employeeLeaveBalance.model"));
const employee_model_1 = __importDefault(require("../employee/employee.model"));
const attendance_model_1 = __importDefault(require("../attendence/attendance.model"));
const axios_1 = require("axios");
const AppError_1 = __importDefault(require("../../errors/AppError"));
class LeaveService {
    /* =============================
            APPLY LEAVE
       ============================= */
    static async applyLeave(payload, employeeId, createdBy) {
        const employee = await employee_model_1.default.findById(employeeId);
        if (!employee) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
        }
        // Validate leave type exists and is active
        const leaveType = await leaveType_model_1.default.findOne({
            _id: payload.leaveType,
            company: employee.company,
            status: "Active",
            isDeleted: false,
        });
        if (!leaveType) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Invalid or inactive leave type!");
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
        // Check leave balance from EmployeeLeaveBalance
        const year = startDate.getFullYear();
        const leaveBalance = await employeeLeaveBalance_model_1.default.findOneAndUpdate({
            employee: employeeId,
            leaveType: payload.leaveType,
            year,
        }, {
            $setOnInsert: {
                employee: employeeId,
                company: employee.company,
                branch: employee.branch,
                leaveType: leaveType._id,
                year,
                totalLeaves: leaveType.totalLeaves,
                usedLeaves: 0,
                remainingLeaves: leaveType.totalLeaves,
            },
        }, { upsert: true, new: true });
        if (!leaveBalance) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Failed to prepare leave balance", `No leave balance found for '${leaveType.name}'. Please contact your admin.`);
        }
        if (leaveBalance.remainingLeaves < totalDays) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", `Insufficient '${leaveType.name}' balance! Available: ${leaveBalance.remainingLeaves} days, Requested: ${totalDays} days`);
        }
        // Check for overlapping leaves
        const overlappingLeave = await leave_model_1.default.findOne({
            employee: employeeId,
            status: { $in: ["Pending", "Approved"] },
            $or: [{ startDate: { $lte: endDate }, endDate: { $gte: startDate } }],
        });
        if (overlappingLeave) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "You already have a leave request for these dates!");
        }
        const leave = await leave_model_1.default.create({
            employee: employeeId,
            company: employee.company,
            branch: employee.branch,
            leaveType: leaveType._id,
            leaveTypeName: leaveType.name,
            startDate,
            endDate,
            totalDays,
            isHalfDay: payload.isHalfDay || false,
            halfDayType: payload.halfDayType,
            reason: payload.reason,
            attachments: payload.attachments,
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
            .populate("leaveType", "name code")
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
            .populate("leaveType", "name code totalLeaves")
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
    static async approveLeave(_id, approvedBy, approvalComment) {
        const leave = await leave_model_1.default.findById(_id);
        if (!leave) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Leave not found!");
        }
        if (leave.status !== "Pending") {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", `Leave is already ${leave.status.toLowerCase()}!`);
        }
        // Deduct from EmployeeLeaveBalance
        const year = new Date(leave.startDate).getFullYear();
        const balanceDoc = await employeeLeaveBalance_model_1.default.findOne({
            employee: leave.employee,
            leaveType: leave.leaveType,
            year,
        });
        if (balanceDoc) {
            balanceDoc.usedLeaves = (balanceDoc.usedLeaves || 0) + leave.totalDays;
            balanceDoc.remainingLeaves = Math.max(0, balanceDoc.totalLeaves - balanceDoc.usedLeaves);
            await balanceDoc.save();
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
        if (approvalComment)
            leave.approvalComment = approvalComment;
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
            const year = new Date(leave.startDate).getFullYear();
            const balanceDoc = await employeeLeaveBalance_model_1.default.findOne({
                employee: leave.employee,
                leaveType: leave.leaveType,
                year,
            });
            if (balanceDoc) {
                balanceDoc.usedLeaves = Math.max(0, (balanceDoc.usedLeaves || 0) - leave.totalDays);
                balanceDoc.remainingLeaves = Math.max(0, balanceDoc.totalLeaves - balanceDoc.usedLeaves);
                await balanceDoc.save();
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
            .populate("leaveType", "name code")
            .sort({ startDate: -1 })
            .lean();
        return leaves;
    }
    /* =============================
            GET LEAVE BALANCE (new)
       ============================= */
    static async getLeaveBalance(employeeId, year) {
        const targetYear = year || new Date().getFullYear();
        const balances = await employeeLeaveBalance_model_1.default.find({
            employee: employeeId,
            year: targetYear,
        })
            .populate("leaveType", "name code totalLeaves description")
            .lean();
        return balances;
    }
    /* =============================
            GET PENDING LEAVES COUNT
       ============================= */
    static async getPendingLeavesCount(companyId, branchId) {
        const filter = {
            company: companyId,
            status: "Pending",
        };
        if (branchId)
            filter.branch = branchId;
        return await leave_model_1.default.countDocuments(filter);
    }
    /* =============================
            GET LEAVE STATS
       ============================= */
    static async getLeaveStats(companyId, year, branchId) {
        const currentYear = year || new Date().getFullYear();
        const startOfYear = new Date(currentYear, 0, 1);
        const endOfYear = new Date(currentYear, 11, 31);
        const baseFilter = {
            company: companyId,
            startDate: { $gte: startOfYear, $lte: endOfYear },
        };
        if (branchId)
            baseFilter.branch = branchId;
        const [total, pending, approved, rejected] = await Promise.all([
            leave_model_1.default.countDocuments({ ...baseFilter }),
            leave_model_1.default.countDocuments({ ...baseFilter, status: "Pending" }),
            leave_model_1.default.countDocuments({ ...baseFilter, status: "Approved" }),
            leave_model_1.default.countDocuments({ ...baseFilter, status: "Rejected" }),
        ]);
        return { total, pending, approved, rejected, year: currentYear };
    }
}
exports.LeaveService = LeaveService;
