import { Router } from "express";
import { BiometricController } from "./biometric.controller";

const router = Router();

/**
 * ============================================================
 *  eSSL BIOMETRIC MACHINE — HTTP PUSH ROUTES
 * ============================================================
 *
 *  Machine configuration (set inside eSSL device menu):
 *    ADMS Server IP:   YOUR_SERVER_IP  (e.g. 103.x.x.x or domain)
 *    ADMS Server Port: 5000            (your Express server port)
 *    Enable Push:      YES
 *
 *  All routes are mounted at: /iclock
 *  Full URL machine will call: http://SERVER_IP:PORT/iclock/cdata
 *
 *  ⚠️  NO JWT authentication — machine has no token.
 *     These routes are registered in app.ts BEFORE auth middleware.
 * ============================================================
 */

// ── Machine Protocol Routes (eSSL ADMS) — NO AUTH ────────────────────────────

// Step 1: Machine handshake + server time sync
router.get("/cdata", BiometricController.handshake);

// Step 2: Machine sends punch data (finger scan happens → POST triggered)
router.post("/cdata", BiometricController.receivePunch);
// 🔥 ADD THIS (VERY IMPORTANT)

// Step 3: Machine polls for commands (some firmware versions)
router.get("/getrequest", BiometricController.getRequest);

// Step 4: Machine sends command acknowledgments
router.post("/devicecmd", BiometricController.deviceCmd);
router.get("/cdata.aspx", BiometricController.handshake);
router.post("/cdata.aspx", BiometricController.receivePunch);
router.get("/getrequest.aspx", BiometricController.getRequest);
router.post("/devicecmd.aspx", BiometricController.deviceCmd);

export default router;
