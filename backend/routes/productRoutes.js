const router = require("express").Router();
const adminOnly = require("../middleware/adminMiddleware");
const controller = require("../controllers/productController");
const protect = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");
const { validate, params, schemas } = require("../validation/schemas");

const verified = protect.verifiedCampus;
router.post("/add", protect, protect.verifiedStudent, upload.single("image"), validate({ body: schemas.listing }), controller.addProduct);
router.get("/", protect.optional, validate({ query: schemas.catalog }), controller.getApprovedProducts);
router.get("/mine", protect, protect.verifiedStudent, validate(), async (req,res)=>{
  const Product=require("../models/Product");
  res.set("Cache-Control","private, no-store").json(await Product.find({seller:req.user._id}).select("product_name price image product_condition approval_status availability deliveryEnabled").sort({createdAt:-1,_id:-1}).limit(100).lean());
});
router.put("/approve/:id", protect, adminOnly, validate({ params: params(), body: schemas.approve }), controller.updateApprovalStatus);
router.get("/pending", protect, adminOnly, validate(), controller.getPendingProducts);
router.get("/admin/all", protect, adminOnly, validate(), controller.getAllProductsAdmin);
router.delete("/:id", protect, verified, validate({ params: params() }), controller.deleteProduct);
const validateEdit = validate({ params: params(), body: schemas.editListing });
router.put("/:id", protect, verified, validateEdit, controller.requireListingOwner,
  upload.single("image"), validateEdit, controller.updateProduct);
router.get("/:id", protect.optional, validate({ params: params() }), controller.getSingleProduct);
module.exports = router;
