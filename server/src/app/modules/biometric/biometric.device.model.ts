import mongoose, { Document, Schema } from "mongoose";

/**
 * BiometricDevice
 * ---------------
 * Maps an eSSL machine's Serial Number (SN) to a Company + Branch.
 *
 * WHY THIS IS NEEDED:
 *   - Multiple companies/branches can have their own machines.
 *   - Employee enroll numbers (biometricId) are NOT globally unique —
 *     "Employee 1" in Company A and "Employee 1" in Company B both
 *     have biometricId = "1" on their respective machines.
 *   - Without device → company/branch mapping, we can't tell which
 *     company's employee punched.
 *
 * FLOW:
 *   Punch arrives with SN="ABC123"
 *     → Look up BiometricDevice by SN
 *     → Get company + branch
 *     → Find Employee where biometricId="1" AND company=<found company>
 *     → Create/update Attendance ✅
 */
export interface IBiometricDevice extends Document {
  serialNumber: string;           // Machine serial number (SN from machine)
  deviceName?: string;            // Friendly name e.g. "Main Gate Machine"
  location?: string;              // Physical location e.g. "Ground Floor Entry"
  company: mongoose.Types.ObjectId;  // Which company owns this machine
  branch?: mongoose.Types.ObjectId;  // Which branch (optional for head office)
  isActive: boolean;
  lastSeenAt?: Date;              // Last time machine sent a heartbeat
  lastPunchAt?: Date;             // Last punch received from this machine
  totalPunchesToday?: number;
  notes?: string;
}

const biometricDeviceSchema = new Schema<IBiometricDevice>(
  {
    serialNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      unique: true,
      index: true,
    },
    deviceName: {
      type: String,
      trim: true,
    },
    location: {
      type: String,
      trim: true,
    },
    company: {
      type: Schema.Types.ObjectId,
      ref: "Tenant",
      required: [true, "Company is required"],
      index: true,
    },
    branch: {
      type: Schema.Types.ObjectId,
      ref: "Branch",
      default: null,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastSeenAt: {
      type: Date,
    },
    lastPunchAt: {
      type: Date,
    },
    totalPunchesToday: {
      type: Number,
      default: 0,
    },
    notes: {
      type: String,
    },
  },
  { timestamps: true }
);

biometricDeviceSchema.index({ company: 1, branch: 1 });

const BiometricDevice = mongoose.model<IBiometricDevice>(
  "BiometricDevice",
  biometricDeviceSchema
);

export default BiometricDevice;
