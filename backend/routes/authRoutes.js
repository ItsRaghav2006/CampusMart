const router = require("express").Router();
const protect = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");
const adminOnly = require("../middleware/adminMiddleware");
const controller = require("../controllers/authController");
const { validate, params, schemas } = require("../validation/schemas");

router.post("/register", validate({ body: schemas.register }), controller.registerUser);
router.post("/login", validate({ body: schemas.login }), controller.loginUser);
router.post("/resend-verification", validate({ body: schemas.email }), controller.resendVerification);
router.post("/verify-email", validate({ body: schemas.verify }), controller.verifyEmail);
router.post("/request-password-reset", validate({ body: schemas.email }), controller.requestPasswordReset);
router.post("/reset-password", validate({ body: schemas.reset }), controller.resetPassword);
router.get("/profile", protect, validate(), controller.getUserProfile);
router.put("/profile", protect, upload.single("profile_image"), validate({ body: schemas.profile }), controller.updateUserProfile);
router.delete("/admin/user/:id", protect, adminOnly, validate({ params: params() }), controller.deleteUser);
router.put("/admin/make-admin/:id", protect, adminOnly, validate({ params: params() }), controller.makeAdmin);
router.get("/admin/users", protect, adminOnly, validate(), controller.getAllUsers);
module.exports = router;
