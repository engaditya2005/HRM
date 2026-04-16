"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toOffsetPagination = toOffsetPagination;
function toOffsetPagination(input) {
    var _a, _b;
    const page = Math.max(1, Number((_a = input.page) !== null && _a !== void 0 ? _a : 1));
    const limit = Math.max(1, Math.min(100, Number((_b = input.limit) !== null && _b !== void 0 ? _b : 10)));
    const skip = (page - 1) * limit;
    return { page, limit, skip };
}
