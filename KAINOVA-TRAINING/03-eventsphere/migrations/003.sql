BEGIN;
CREATE ROLE sphere_runtime NOLOGIN;
GRANT USAGE ON SCHEMA public TO sphere_runtime;
GRANT SELECT,INSERT ON users,images,logs TO sphere_runtime;
GRANT SELECT,INSERT,UPDATE ON events,types,bookings TO sphere_runtime;
GRANT SELECT,INSERT,DELETE ON staff,sessions TO sphere_runtime;
GRANT SELECT,INSERT,DELETE,UPDATE ON limits TO sphere_runtime;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO sphere_runtime;
COMMIT;
