"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RosterService = void 0;
const mongoose_1 = require("mongoose");
const axios_1 = require("axios");
const AppError_1 = __importDefault(require("../../errors/AppError"));
const roster_model_1 = __importDefault(require("./roster.model"));
class RosterService {
    static normalizeDate(date) {
        const value = new Date(date);
        value.setHours(0, 0, 0, 0);
        return value;
    }
    static async createRoster(payload, createdBy) {
        if (!payload.employee || !payload.rosterDate) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Employee and roster date are required");
        }
        const rosterDate = this.normalizeDate(payload.rosterDate);
        const existing = await roster_model_1.default.findOne({
            employee: payload.employee,
            rosterDate,
            isDeleted: false,
        });
        if (existing) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Roster already exists for this employee and date");
        }
        return roster_model_1.default.create({
            ...payload,
            rosterDate,
            createdBy,
        });
    }
    static async bulkAssignRoster(payload, createdBy) {
        const from = this.normalizeDate(payload.fromDate);
        const to = this.normalizeDate(payload.toDate);
        if (from > to) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "fromDate cannot be greater than toDate");
        }
        const operations = [];
        for (const employeeId of payload.employees) {
            const currentDate = new Date(from);
            while (currentDate <= to) {
                operations.push({
                    updateOne: {
                        filter: {
                            employee: new mongoose_1.Types.ObjectId(employeeId),
                            rosterDate: new Date(currentDate),
                            isDeleted: false,
                        },
                        update: {
                            $set: {
                                company: payload.company,
                                branch: payload.branch,
                                shift: payload.shift,
                                status: payload.status || "Scheduled",
                                notes: payload.notes,
                            },
                            $setOnInsert: {
                                isPublished: false,
                                createdBy,
                            },
                        },
                        upsert: true,
                    },
                });
                currentDate.setDate(currentDate.getDate() + 1);
            }
        }
        if (operations.length > 0) {
            await roster_model_1.default.bulkWrite(operations);
        }
        return {
            assignedRecords: operations.length,
            employees: payload.employees.length,
            fromDate: from,
            toDate: to,
        };
    }
    static async getAllRosters(filter = {}, query = { page: 1, limit: 31 }) {
        const page = query.page || 1;
        const limit = query.limit || 31;
        const skip = (page - 1) * limit;
        const finalFilter = { ...filter, isDeleted: false };
        const rosters = await roster_model_1.default.find(finalFilter)
            .select("-__v")
            .populate("company", "name code")
            .populate("branch", "name code")
            .populate("employee", "employeeId firstName lastName")
            .populate("shift", "name code startTime endTime")
            .sort({ rosterDate: 1, createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean();
        const total = await roster_model_1.default.countDocuments(finalFilter);
        return {
            rosters,
            total,
            page,
            totalPages: Math.ceil(total / limit),
        };
    }
    static async getRosterById(_id) {
        const roster = await roster_model_1.default.findById(_id)
            .select("-__v")
            .populate("company", "name code")
            .populate("branch", "name code")
            .populate("employee", "employeeId firstName lastName")
            .populate("shift", "name code startTime endTime")
            .lean();
        if (!roster || roster.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Roster not found!");
        }
        return roster;
    }
    static async getEmployeeRoster(employeeId, month, year) {
        const startDate = new Date(year, month - 1, 1);
        const endDate = new Date(year, month, 0, 23, 59, 59, 999);
        const rosters = await roster_model_1.default.find({
            employee: employeeId,
            rosterDate: { $gte: startDate, $lte: endDate },
            isDeleted: false,
        })
            .select("-__v")
            .populate("shift", "name code startTime endTime")
            .sort({ rosterDate: 1 })
            .lean();
        return {
            employeeId,
            month,
            year,
            rosters,
        };
    }
    static async updateRoster(_id, payload) {
        const existingRoster = await roster_model_1.default.findById(_id).lean();
        if (!existingRoster || existingRoster.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Roster not found!");
        }
        const employeeId = payload.employee || existingRoster.employee;
        const rosterDate = payload.rosterDate
            ? this.normalizeDate(payload.rosterDate)
            : existingRoster.rosterDate;
        const duplicate = await roster_model_1.default.findOne({
            employee: employeeId,
            rosterDate,
            _id: { $ne: _id },
            isDeleted: false,
        });
        if (duplicate) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Roster already exists for this employee and date");
        }
        const roster = await roster_model_1.default.findByIdAndUpdate(_id, { ...payload, rosterDate }, { new: true })
            .select("-__v")
            .populate("employee", "employeeId firstName lastName")
            .populate("shift", "name code startTime endTime")
            .lean();
        if (!roster || roster.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Roster not found!");
        }
        return roster;
    }
    static async publishRoster(_id, isPublished) {
        const roster = await roster_model_1.default.findByIdAndUpdate(_id, { isPublished }, { new: true })
            .select("-__v")
            .lean();
        if (!roster || roster.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Roster not found!");
        }
        return roster;
    }
    static async deleteRoster(_id) {
        const roster = await roster_model_1.default.findByIdAndUpdate(_id, { isDeleted: true, isPublished: false }, { new: true }).lean();
        if (!roster) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Roster not found!");
        }
        return roster;
    }
}
exports.RosterService = RosterService;
