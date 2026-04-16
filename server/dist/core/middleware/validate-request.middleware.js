"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateRequest = validateRequest;
const validation_error_1 = require("../errors/validation.error");
function validateRequest(schemas) {
    return (req, _res, next) => {
        const issues = [];
        for (const [source, schema] of Object.entries(schemas)) {
            if (!schema)
                continue;
            const result = schema.safeParse(req[source]);
            if (!result.success) {
                for (const issue of result.error.issues) {
                    issues.push({
                        field: `${source}.${issue.path.join(".")}`,
                        message: issue.message,
                    });
                }
            }
            else {
                req[source] = result.data;
            }
        }
        if (issues.length > 0) {
            throw new validation_error_1.ValidationError(issues);
        }
        next();
    };
}
