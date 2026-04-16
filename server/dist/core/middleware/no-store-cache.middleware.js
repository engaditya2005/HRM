"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.noStoreCache = void 0;
const noStoreCache = (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    next();
};
exports.noStoreCache = noStoreCache;
