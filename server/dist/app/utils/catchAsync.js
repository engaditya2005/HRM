"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.catchAsync = void 0;
const catchAsync = (cb) => {
    return (req, res, next) => {
        Promise.resolve(cb(req, res, next)).catch((error) => next(error));
    };
};
exports.catchAsync = catchAsync;
