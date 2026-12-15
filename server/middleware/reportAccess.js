const db = require('../config/db');

// Reports and document downloads fail closed. Read current account/role grants
// on every request so revoked permissions and stale sessions cannot retain access.
function requireCurrentPermission(permission) {
  return async (req, res, next) => {
    try {
      // Authentication already loaded this request's persisted identity. Reuse
      // only that request-local result; the next HTTP request always reloads it.
      if(req.currentStaffIdentity){
        res.setHeader('Cache-Control','no-store');
        if(permission!==null&&!req.user.Permissions?.includes(permission))return res.status(403).json({error:'Access denied. Missing permission or inactive account.'});
        return next();
      }
      const { rows } = await db.query(
        `SELECT u."UserID", u."Username", u."Name", u."Designation", u."IsActive",
                u."RegionID",u."ZoneID",u."DivisionID",u."CircleID",u."WardID",
                EXISTS (SELECT 1 FROM "Role" r WHERE r."RoleName"=u."Designation" AND r."IsActive"=TRUE) AS "RoleActive",
                ARRAY(SELECT p."PermissionKey" FROM "Role" r
                  JOIN "RolePermission" rp ON rp."RoleID"=r."RoleID"
                  JOIN "Permission" p ON p."PermissionID"=rp."PermissionID"
                  WHERE r."RoleName"=u."Designation" AND r."IsActive"=TRUE) AS "Permissions",
                EXISTS (
                  SELECT 1 FROM "Role" r
                  JOIN "RolePermission" rp ON rp."RoleID" = r."RoleID"
                  JOIN "Permission" p ON p."PermissionID" = rp."PermissionID"
                  WHERE r."RoleName" = u."Designation" AND r."IsActive" = TRUE
                    AND p."PermissionKey" = $2
                ) AS "Allowed"
         FROM "Users" u WHERE u."UserID" = $1`,
        [req.user.UserID, permission]
      );
      const user = rows[0];
      res.setHeader('Cache-Control', 'no-store');
      if (!user || user.IsActive === false || !user.RoleActive || (permission !== null && !user.Allowed)) {
        return res.status(403).json({ error: 'Access denied. Missing permission or inactive account.' });
      }
      req.user = { ...req.user, ...user };
      req.currentStaffIdentity=true;
      next();
    } catch (error) {
      // A database failure must never fall through to an unrestricted handler.
      console.error('[reports] Authorization unavailable:', error.code || 'DATABASE_ERROR');
      res.status(503).json({ error: 'Authorization service is temporarily unavailable. Please retry.' });
    }
  };
}

// Identity refresh before object scope checks; callers must also enforce their action permission.
const requireCurrentIdentity = requireCurrentPermission(null);
module.exports = { requireCurrentPermission, requireCurrentIdentity };
