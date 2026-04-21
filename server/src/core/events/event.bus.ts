import { EventEmitter } from "events";
import { EventMap, EventName } from "./event.types";
import { logger } from "../utils/logger.util";

class TypedEventBus {
  private emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(50);
  }

  emit<E extends EventName>(event: E, payload: EventMap[E]): void {
    logger.debug({ event, payload }, "Event emitted");
    this.emitter.emit(event, payload);
  }

  on<E extends EventName>(
    event: E,
    handler: (payload: EventMap[E]) => void | Promise<void>
  ): void {
    this.emitter.on(event, async (payload: EventMap[E]) => {
      try {
        await handler(payload);
      } catch (err) {
        logger.error(
          { err, event },
          `Event handler failed for '${event}'`
        );
      }
    });
  }

  once<E extends EventName>(
    event: E,
    handler: (payload: EventMap[E]) => void | Promise<void>
  ): void {
    this.emitter.once(event, async (payload: EventMap[E]) => {
      try {
        await handler(payload);
      } catch (err) {
        logger.error(
          { err, event },
          `One-time event handler failed for '${event}'`
        );
      }
    });
  }

  removeAllListeners(event?: EventName): void {
    this.emitter.removeAllListeners(event);
  }
}

export const eventBus = new TypedEventBus();