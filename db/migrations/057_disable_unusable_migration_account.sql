-- An old migration creates this unusable placeholder with a literal non-bcrypt
-- value. Keep the row and all historical references; do not touch configured users.
UPDATE "Users" SET "IsActive"=FALSE
WHERE "Username"='director_admin'
  AND "Designation"='DirectorOfAdministration'
  AND "PasswordHash"='$2b$10$defaulthash';
