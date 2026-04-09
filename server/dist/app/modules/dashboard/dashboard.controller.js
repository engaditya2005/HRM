"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.DashboardController = void 0;
const catchAsync_1 = require("../../utils/catchAsync");
const sendResponse_1 = __importDefault(require("../../utils/sendResponse"));
const http_status_1 = __importDefault(require("http-status"));
const AppError_1 = __importDefault(require("../../errors/AppError"));
const axios_1 = require("axios");
const employee_model_1 = __importDefault(require("../employee/employee.model"));
const attendance_model_1 = __importDefault(require("../attendence/attendance.model"));
const leave_model_1 = __importDefault(require("../leave/leave.model"));
const company_model_1 = __importDefault(require("../company/company.model"));
const branch_model_1 = __importDefault(require("../branch/branch.model"));
const department_model_1 = __importDefault(require("../department/department.model"));
const payroll_model_1 = __importDefault(require("../payroll/payroll.model"));
const user_model_1 = __importDefault(require("../user/user.model"));
class DashboardController {
}
exports.DashboardController = DashboardController;
_a = DashboardController;
DashboardController.getSuperAdminDashboard = (0, catchAsync_1.catchAsync)(async (_req, res) => {
    // Fetch all active company IDs first
    const activeCompanies = await company_model_1.default.find({ isDeleted: false }).select("_id").lean();
    const activeCompanyIds = activeCompanies.map(c => c._id);
    const [totalCompaniesCount, activeCompaniesCount, totalBranches, totalCompanyAdmins,] = await Promise.all([
        company_model_1.default.countDocuments({ isDeleted: false }),
        company_model_1.default.countDocuments({ isDeleted: false, isActive: true }),
        branch_model_1.default.countDocuments({ isDeleted: false, company: { $in: activeCompanyIds } }),
        user_model_1.default.countDocuments({ role: "ADMIN", isDeleted: false, company: { $in: activeCompanyIds } }),
    ]);
    // For better accuracy, we should check if branch is not deleted for branch-related stats
    const activeBranches = await branch_model_1.default.find({ isDeleted: false, company: { $in: activeCompanyIds } }).select("_id").lean();
    const activeBranchIds = activeBranches.map(b => b._id);
    const [realTotalBranchAdmins, realTotalEmployees] = await Promise.all([
        user_model_1.default.countDocuments({
            role: "JUNIOR_ADMIN",
            isDeleted: false,
            company: { $in: activeCompanyIds },
            branch: { $in: activeBranchIds }
        }),
        employee_model_1.default.countDocuments({
            isDeleted: false,
            company: { $in: activeCompanyIds },
            $or: [
                { branch: { $exists: false } },
                { branch: null },
                { branch: { $in: activeBranchIds } }
            ]
        })
    ]);
    const [recentCompanies, recentCompanyAdmins, recentBranchAdmins] = await Promise.all([
        company_model_1.default.find({ isDeleted: false })
            .select("name code email isActive createdAt")
            .sort({ createdAt: -1 })
            .limit(5)
            .lean(),
        user_model_1.default.find({ role: "ADMIN", isDeleted: false, company: { $in: activeCompanyIds } })
            .select("name email company isActive createdAt")
            .populate("company", "name code")
            .sort({ createdAt: -1 })
            .limit(5)
            .lean(),
        user_model_1.default.find({
            role: "JUNIOR_ADMIN",
            isDeleted: false,
            company: { $in: activeCompanyIds },
            branch: { $in: activeBranchIds }
        })
            .select("name email company branch isActive createdAt")
            .populate("company", "name code")
            .populate("branch", "name code")
            .sort({ createdAt: -1 })
            .limit(5)
            .lean(),
    ]);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Super Admin dashboard data fetched successfully",
        data: {
            stats: {
                totalCompanies: totalCompaniesCount,
                activeCompanies: activeCompaniesCount,
                totalEmployees: realTotalEmployees,
                totalBranches,
                totalCompanyAdmins,
                totalBranchAdmins: realTotalBranchAdmins,
            },
            recentCompanies,
            recentCompanyAdmins,
            recentBranchAdmins,
        },
    });
});
DashboardController.getAdminDashboard = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c;
    const loggedInUser = res.locals.user;
    const companyId = loggedInUser.company;
    if (!companyId) {
        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Company not found");
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const currentMonth = today.getMonth() + 1;
    const currentYear = today.getFullYear();
    const [totalEmployees, activeEmployees, totalBranches, totalDepartments, totalBranchAdmins, todayPresent, todayAbsent, todayOnLeave, pendingLeaves, monthlyPayroll,] = await Promise.all([
        employee_model_1.default.countDocuments({ company: companyId, isDeleted: false }),
        employee_model_1.default.countDocuments({
            company: companyId,
            isDeleted: false,
            isActive: true,
            employmentStatus: "Active",
        }),
        branch_model_1.default.countDocuments({ company: companyId, isDeleted: false }),
        department_model_1.default.countDocuments({ company: companyId, isDeleted: false }),
        user_model_1.default.countDocuments({ company: companyId, role: "JUNIOR_ADMIN", isDeleted: false }),
        attendance_model_1.default.countDocuments({
            company: companyId,
            date: today,
            status: { $in: ["Present", "Late"] },
        }),
        attendance_model_1.default.countDocuments({
            company: companyId,
            date: today,
            status: "Absent",
        }),
        attendance_model_1.default.countDocuments({
            company: companyId,
            date: today,
            status: "On-Leave",
        }),
        leave_model_1.default.countDocuments({
            company: companyId,
            status: "Pending",
        }),
        payroll_model_1.default.aggregate([
            {
                $match: {
                    company: companyId,
                    month: currentMonth,
                    year: currentYear,
                },
            },
            {
                $group: {
                    _id: null,
                    totalNetSalary: { $sum: "$netSalary" },
                    count: { $sum: 1 },
                },
            },
        ]),
    ]);
    // Filter admins and employees by active branches
    const activeBranches = await branch_model_1.default.find({ company: companyId, isDeleted: false }).select("_id").lean();
    const activeBranchIds = activeBranches.map(b => b._id);
    const [realTotalBranchAdmins, realTotalEmployees, realActiveEmployees, realTotalDepartments] = await Promise.all([
        user_model_1.default.countDocuments({
            company: companyId,
            role: "JUNIOR_ADMIN",
            isDeleted: false,
            branch: { $in: activeBranchIds }
        }),
        employee_model_1.default.countDocuments({
            company: companyId,
            isDeleted: false,
            $or: [
                { branch: { $exists: false } },
                { branch: null },
                { branch: { $in: activeBranchIds } }
            ]
        }),
        employee_model_1.default.countDocuments({
            company: companyId,
            isDeleted: false,
            isActive: true,
            employmentStatus: "Active",
            $or: [
                { branch: { $exists: false } },
                { branch: null },
                { branch: { $in: activeBranchIds } }
            ]
        }),
        department_model_1.default.countDocuments({
            company: companyId,
            isDeleted: false,
            $or: [
                { branch: { $exists: false } },
                { branch: null },
                { branch: { $in: activeBranchIds } }
            ]
        })
    ]);
    const [recentEmployees, pendingLeaveRequests, recentBranchAdmins] = await Promise.all([
        employee_model_1.default.find({
            company: companyId,
            isDeleted: false,
            $or: [
                { branch: { $exists: false } },
                { branch: null },
                { branch: { $in: activeBranchIds } }
            ]
        })
            .select("employeeId firstName lastName email joiningDate department")
            .populate("department", "name")
            .sort({ createdAt: -1 })
            .limit(5)
            .lean(),
        leave_model_1.default.find({
            company: companyId,
            status: "Pending",
            $or: [
                { branch: { $exists: false } },
                { branch: null },
                { branch: { $in: activeBranchIds } }
            ]
        })
            .select("leaveType startDate endDate totalDays reason")
            .populate("employee", "firstName lastName employeeId")
            .sort({ createdAt: -1 })
            .limit(5)
            .lean(),
        user_model_1.default.find({
            company: companyId,
            role: "JUNIOR_ADMIN",
            isDeleted: false,
            branch: { $in: activeBranchIds }
        })
            .select("name email branch isActive createdAt")
            .populate("branch", "name code")
            .sort({ createdAt: -1 })
            .limit(5)
            .lean(),
    ]);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Admin dashboard data fetched successfully",
        data: {
            stats: {
                totalEmployees: realTotalEmployees,
                activeEmployees: realActiveEmployees,
                totalBranches,
                totalDepartments: realTotalDepartments,
                totalBranchAdmins: realTotalBranchAdmins,
                todayAttendance: {
                    present: todayPresent,
                    absent: todayAbsent,
                    onLeave: todayOnLeave,
                },
                pendingLeaves,
                monthlyPayroll: {
                    totalAmount: ((_b = monthlyPayroll[0]) === null || _b === void 0 ? void 0 : _b.totalNetSalary) || 0,
                    employeesCount: ((_c = monthlyPayroll[0]) === null || _c === void 0 ? void 0 : _c.count) || 0,
                },
            },
            recentEmployees,
            recentBranchAdmins,
            pendingLeaveRequests,
        },
    });
});
DashboardController.getBranchAdminDashboard = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c;
    const loggedInUser = res.locals.user;
    const companyId = loggedInUser.company;
    const branchId = loggedInUser.branch;
    if (!companyId || !branchId) {
        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Company or branch not found");
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const currentMonth = today.getMonth() + 1;
    const currentYear = today.getFullYear();
    const [totalEmployees, activeEmployees, todayPresent, todayAbsent, todayOnLeave, pendingLeaves, monthlyPayroll,] = await Promise.all([
        employee_model_1.default.countDocuments({ company: companyId, branch: branchId, isDeleted: false }),
        employee_model_1.default.countDocuments({
            company: companyId,
            branch: branchId,
            isDeleted: false,
            isActive: true,
            employmentStatus: "Active",
        }),
        attendance_model_1.default.countDocuments({
            company: companyId,
            branch: branchId,
            date: today,
            status: { $in: ["Present", "Late"] },
        }),
        attendance_model_1.default.countDocuments({
            company: companyId,
            branch: branchId,
            date: today,
            status: "Absent",
        }),
        attendance_model_1.default.countDocuments({
            company: companyId,
            branch: branchId,
            date: today,
            status: "On-Leave",
        }),
        leave_model_1.default.countDocuments({
            company: companyId,
            branch: branchId,
            status: "Pending",
        }),
        payroll_model_1.default.aggregate([
            {
                $match: {
                    company: companyId,
                    branch: branchId,
                    month: currentMonth,
                    year: currentYear,
                },
            },
            {
                $group: {
                    _id: null,
                    totalNetSalary: { $sum: "$netSalary" },
                    count: { $sum: 1 },
                },
            },
        ]),
    ]);
    const [recentEmployees, pendingLeaveRequests, todayAttendanceDetails] = await Promise.all([
        employee_model_1.default.find({ company: companyId, branch: branchId, isDeleted: false })
            .select("employeeId firstName lastName email joiningDate department")
            .populate("department", "name")
            .sort({ createdAt: -1 })
            .limit(5)
            .lean(),
        leave_model_1.default.find({ company: companyId, branch: branchId, status: "Pending" })
            .select("leaveType startDate endDate totalDays reason")
            .populate("employee", "firstName lastName employeeId")
            .sort({ createdAt: -1 })
            .limit(5)
            .lean(),
        attendance_model_1.default.find({
            company: companyId,
            branch: branchId,
            date: today,
        })
            .select("employee checkIn checkOut status totalHours isLate lateMinutes isEarlyLeave earlyLeaveMinutes")
            .populate("employee", "firstName lastName employeeId")
            .sort({ checkIn: -1, createdAt: -1 })
            .limit(10)
            .lean(),
    ]);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Branch Admin dashboard data fetched successfully",
        data: {
            stats: {
                totalEmployees,
                activeEmployees,
                todayAttendance: {
                    present: todayPresent,
                    absent: todayAbsent,
                    onLeave: todayOnLeave,
                },
                pendingLeaves,
                monthlyPayroll: {
                    totalAmount: ((_b = monthlyPayroll[0]) === null || _b === void 0 ? void 0 : _b.totalNetSalary) || 0,
                    employeesCount: ((_c = monthlyPayroll[0]) === null || _c === void 0 ? void 0 : _c.count) || 0,
                },
            },
            recentEmployees,
            pendingLeaveRequests,
            todayAttendanceDetails,
        },
    });
});
DashboardController.getHRDashboard = (0, catchAsync_1.catchAsync)(async (_req, res) => {
    var _b, _c;
    const loggedInUser = res.locals.user;
    const companyId = loggedInUser.company;
    const branchId = loggedInUser.branch;
    if (!companyId) {
        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Company not found for this HR user");
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const currentMonth = today.getMonth() + 1;
    const currentYear = today.getFullYear();
    // Build branch-aware filter (HR may or may not have a branch assigned)
    const baseFilter = { company: companyId, isDeleted: false };
    const attendanceFilter = { company: companyId, date: today };
    const leaveFilter = { company: companyId, status: "Pending" };
    const payrollMatch = { company: companyId, month: currentMonth, year: currentYear };
    if (branchId) {
        baseFilter.branch = branchId;
        attendanceFilter.branch = branchId;
        leaveFilter.branch = branchId;
        payrollMatch.branch = branchId;
    }
    const [totalEmployees, activeEmployees, todayPresent, todayAbsent, todayOnLeave, pendingLeaves, monthlyPayroll,] = await Promise.all([
        employee_model_1.default.countDocuments({ ...baseFilter }),
        employee_model_1.default.countDocuments({ ...baseFilter, isActive: true, employmentStatus: "Active" }),
        attendance_model_1.default.countDocuments({ ...attendanceFilter, status: { $in: ["Present", "Late"] } }),
        attendance_model_1.default.countDocuments({ ...attendanceFilter, status: "Absent" }),
        attendance_model_1.default.countDocuments({ ...attendanceFilter, status: "On-Leave" }),
        leave_model_1.default.countDocuments({ ...leaveFilter }),
        payroll_model_1.default.aggregate([
            { $match: payrollMatch },
            { $group: { _id: null, totalNetSalary: { $sum: "$netSalary" }, count: { $sum: 1 } } },
        ]),
    ]);
    const employeeQuery = { ...baseFilter };
    const [recentEmployees, pendingLeaveRequests] = await Promise.all([
        employee_model_1.default.find(employeeQuery)
            .select("employeeId firstName lastName email joiningDate department")
            .populate("department", "name")
            .sort({ createdAt: -1 })
            .limit(5)
            .lean(),
        leave_model_1.default.find({ ...leaveFilter })
            .select("leaveType startDate endDate totalDays reason")
            .populate("employee", "firstName lastName employeeId")
            .sort({ createdAt: -1 })
            .limit(5)
            .lean(),
    ]);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "HR dashboard data fetched successfully",
        data: {
            stats: {
                totalEmployees,
                activeEmployees,
                todayAttendance: {
                    present: todayPresent,
                    absent: todayAbsent,
                    onLeave: todayOnLeave,
                },
                pendingLeaves,
                monthlyPayroll: {
                    totalAmount: ((_b = monthlyPayroll[0]) === null || _b === void 0 ? void 0 : _b.totalNetSalary) || 0,
                    employeesCount: ((_c = monthlyPayroll[0]) === null || _c === void 0 ? void 0 : _c.count) || 0,
                },
            },
            recentEmployees,
            pendingLeaveRequests,
        },
    });
});
DashboardController.getEmployeeDashboard = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const loggedInUser = res.locals.user;
    const employee = await employee_model_1.default.findOne({ user: loggedInUser._id })
        .populate("company", "name")
        .populate("branch", "name")
        .populate("department", "name")
        .populate("designation", "title")
        .lean();
    if (!employee) {
        throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee profile not found!");
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const currentMonth = today.getMonth() + 1;
    const currentYear = today.getFullYear();
    const startOfMonth = new Date(currentYear, currentMonth - 1, 1);
    const endOfMonth = new Date(currentYear, currentMonth, 0);
    const todayAttendance = await attendance_model_1.default.findOne({
        employee: employee._id,
        date: today,
    }).lean();
    const monthlyAttendance = await attendance_model_1.default.find({
        employee: employee._id,
        date: { $gte: startOfMonth, $lte: endOfMonth },
    }).lean();
    let presentDays = 0;
    let absentDays = 0;
    let leaveDays = 0;
    monthlyAttendance.forEach((att) => {
        if (att.status === "Present" || att.status === "Late") {
            presentDays++;
        }
        else if (att.status === "Absent") {
            absentDays++;
        }
        else if (att.status === "On-Leave") {
            leaveDays++;
        }
    });
    const leaveBalance = employee.leaveBalance || {
        casual: 12,
        sick: 12,
        earned: 15,
        unpaid: 0,
    };
    const pendingLeaves = await leave_model_1.default.find({
        employee: employee._id,
        status: "Pending",
    })
        .select("leaveType startDate endDate totalDays status")
        .sort({ createdAt: -1 })
        .limit(3)
        .lean();
    const recentPayslips = await payroll_model_1.default.find({
        employee: employee._id,
    })
        .select("month year netSalary paymentStatus paymentDate")
        .sort({ year: -1, month: -1 })
        .limit(3)
        .lean();
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Employee dashboard data fetched successfully",
        data: {
            profile: {
                employeeId: employee.employeeId,
                name: `${employee.firstName} ${employee.lastName}`,
                email: employee.email,
                phone: employee.phone,
                company: employee.company,
                branch: employee.branch,
                department: employee.department,
                designation: employee.designation,
                joiningDate: employee.joiningDate,
            },
            todayAttendance: todayAttendance
                ? {
                    checkIn: todayAttendance.checkIn,
                    checkOut: todayAttendance.checkOut,
                    status: todayAttendance.status,
                    totalHours: todayAttendance.totalHours,
                }
                : null,
            monthlyAttendanceSummary: {
                present: presentDays,
                absent: absentDays,
                onLeave: leaveDays,
            },
            leaveBalance,
            pendingLeaves,
            recentPayslips,
        },
    });
});
