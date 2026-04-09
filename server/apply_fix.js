const fs = require('fs');
const path = require('path');

const authServicePath = 'c:\\Users\\ankus\\Downloads\\HRM\\HRM\\server\\src\\app\\modules\\auth\\auth.service.ts';
let content = fs.readFileSync(authServicePath, 'utf8');

// 1. Update generateTokens
content = content.replace(
  /function generateTokens\(userId: string, role: string\) {/,
  'function generateTokens(userId: string, role: string, impersonatorId?: string) {'
);
content = content.replace(
  /jwt\.sign\({ id: userId, role \}, JWT_SECRET/,
  'jwt.sign({ id: userId, role, impersonatorId }, JWT_SECRET'
);
content = content.replace(
  /jwt\.sign\({ id: userId \}, JWT_REFRESH_SECRET/,
  'jwt.sign({ id: userId, impersonatorId }, JWT_REFRESH_SECRET'
);

// 2. Update refreshToken to propagate impersonatorId
content = content.replace(
  /const \{ accessToken, refreshToken: newRefreshToken \} = generateTokens\(user\._id\.toString\(\), user\.role\);/,
  'const { accessToken, refreshToken: newRefreshToken } = generateTokens(user._id.toString(), user.role, payload.impersonatorId);'
);

// 3. Update switchUser to set impersonatorId
content = content.replace(
  /const \{ accessToken, refreshToken \} = generateTokens\(targetUser\._id\.toString\(\), targetUser\.role\);/,
  'const { accessToken, refreshToken } = generateTokens(targetUser._id.toString(), targetUser.role, actorUserId);'
);

// 4. Add switchBack method
if (!content.includes('static async switchBack')) {
  const switchBackMethod = `
  /* =============================
          SWITCH BACK (RESTORE)
     ============================= */
  static async switchBack(impersonatorId: string) {
    const originalUser = await UserModel.findById(impersonatorId)
      .select("-password -__v")
      .populate("company", "name code")
      .populate("branch", "name code")
      .lean();

    if (!originalUser || originalUser.isDeleted || !originalUser.isActive) {
      throw new AppError(HttpStatusCode.Unauthorized, "Restore Failed", "Original user account is no longer available");
    }

    const { accessToken, refreshToken } = generateTokens(originalUser._id.toString(), originalUser.role);
    await saveRefreshToken(originalUser._id.toString(), refreshToken);

    return { user: originalUser, accessToken, refreshToken };
  }
`;
  content = content.replace(/(\n  \/\* =============================\n          SWITCH USER \(SUPER\/COMPANY ADMIN\))/ , switchBackMethod + '$1');
}

fs.writeFileSync(authServicePath, content);

// Update middleware
const middlewarePath = 'c:\\Users\\ankus\\Downloads\\HRM\\HRM\\server\\src\\app\\middleware\\jwtAuth.middleware.ts';
let mwContent = fs.readFileSync(middlewarePath, 'utf8');

mwContent = mwContent.replace(
  /role: string;/,
  'role: string;\n  impersonatorId?: string;'
);

mwContent = mwContent.replace(
  /res\.locals\.user = user;/,
  'res.locals.user = user;\n    if ((decoded as any).impersonatorId) {\n      res.locals.impersonatorId = (decoded as any).impersonatorId;\n    }'
);

fs.writeFileSync(middlewarePath, mwContent);

console.log('Successfully updated AuthService and Middleware');
