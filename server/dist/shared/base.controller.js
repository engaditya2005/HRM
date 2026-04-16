"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BaseController = void 0;
class BaseController {
    ok(res, data, message = "Success") {
        return res.status(200).json({ success: true, message, data });
    }
}
exports.BaseController = BaseController;
