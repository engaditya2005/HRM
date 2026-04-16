"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const tenant_controller_1 = require("./tenant.controller");
const router = (0, express_1.Router)();
router.get("/", tenant_controller_1.TenantController.list);
exports.default = router;
