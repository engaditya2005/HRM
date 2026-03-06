"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateRequest = void 0;
/**
 * Middleware to validate request body, query or params using Zod schema
 * @param schema Zod schema object (body/query/params)
 */
const validateRequest = (schema) => {
    return (req, res, next) => {
        var _a;
        try {
            // Validate body, query or params depending on schema definition
            schema.parse({
                body: req.body,
                query: req.query,
                params: req.params,
            });
            next();
        }
        catch (error) {
            // Zod errors
            const errors = (_a = error.errors) === null || _a === void 0 ? void 0 : _a.map((err) => ({
                path: err.path.join("."),
                message: err.message,
            }));
            return res.status(400).json({
                success: false,
                message: "Validation failed",
                errors,
            });
        }
    };
};
exports.validateRequest = validateRequest;
