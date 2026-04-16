"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.connectDB = exports.corsConfig = exports.env = void 0;
var env_config_1 = require("./env.config");
Object.defineProperty(exports, "env", { enumerable: true, get: function () { return env_config_1.env; } });
var cors_config_1 = require("./cors.config");
Object.defineProperty(exports, "corsConfig", { enumerable: true, get: function () { return cors_config_1.corsConfig; } });
var db_config_1 = require("./db.config");
Object.defineProperty(exports, "connectDB", { enumerable: true, get: function () { return db_config_1.connectDB; } });
