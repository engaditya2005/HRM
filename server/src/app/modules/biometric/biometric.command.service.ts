import BiometricEnrollmentCommand from "./biometric.enrollment-command.model";

export class BiometricCommandService {
  static async getNextQueuedCommand(deviceSN: string) {
    const command = await BiometricEnrollmentCommand.findOneAndUpdate(
      {
        deviceSN: deviceSN.toUpperCase(),
        status: "QUEUED",
      },
      {
        $set: {
          status: "SENT",
          sentAt: new Date(),
        },
      },
      {
        sort: { queuedAt: 1 },
        new: true,
      }
    ).lean();

    return command;
  }

  static async acknowledgeLatestSent(deviceSN: string, responseText: string) {
    return BiometricEnrollmentCommand.findOneAndUpdate(
      {
        deviceSN: deviceSN.toUpperCase(),
        status: "SENT",
      },
      {
        $set: {
          status: "ACKNOWLEDGED",
          acknowledgedAt: new Date(),
          responseText: responseText || null,
        },
      },
      {
        sort: { sentAt: -1 },
        new: true,
      }
    ).lean();
  }
}

