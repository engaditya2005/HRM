"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.eventBus = void 0;
const events_1 = require("events");
const logger_util_1 = require("../utils/logger.util");
class TypedEventBus {
    constructor() {
        this.emitter = new events_1.EventEmitter();
        this.emitter.setMaxListeners(50);
    }
    emit(event, payload) {
        logger_util_1.logger.debug({ event, payload }, "Event emitted");
        this.emitter.emit(event, payload);
    }
    on(event, handler) {
        this.emitter.on(event, async (payload) => {
            try {
                await handler(payload);
            }
            catch (err) {
                logger_util_1.logger.error({ err, event }, `Event handler failed for '${event}'`);
            }
        });
    }
    once(event, handler) {
        this.emitter.once(event, async (payload) => {
            try {
                await handler(payload);
            }
            catch (err) {
                logger_util_1.logger.error({ err, event }, `One-time event handler failed for '${event}'`);
            }
        });
    }
    removeAllListeners(event) {
        this.emitter.removeAllListeners(event);
    }
}
exports.eventBus = new TypedEventBus();
