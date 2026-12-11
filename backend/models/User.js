const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
    },
    password: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      default: "student",
      enum: ["student", "admin"],
    },
    profile_image: {
      type: String,
      default: ""
    },
    offerEmails: { type:Boolean, default:true },
    wishlistNotices: { type:Boolean, default:true },
    campus: { type: String, trim: true, maxlength: 100, default: "" },
    phone: { type: String, default: "" },
    emailVerifiedAt: { type: Date },
    sessionVersion: { type: Number, default: 0, select: false },
    verificationHash: { type: String, select: false },
    verificationExpiresAt: { type: Date, select: false },
    verificationSentAt: { type: Date, select: false },
    resetHash: { type: String, select: false },
    resetExpiresAt: { type: Date, select: false },
    resetSentAt: { type: Date, select: false }
  },
  { timestamps: true, toJSON: { transform: (_doc, result) => {
    for (const key of ["password", "sessionVersion", "verificationHash", "verificationExpiresAt", "verificationSentAt", "resetHash", "resetExpiresAt", "resetSentAt"]) delete result[key];
    return result;
  } } }
);

userSchema.index({ email: 1 }, { name: "email_casefold_unique", unique: true, collation: { locale: "en", strength: 2 } });
userSchema.index({ verificationHash: 1 }, { sparse: true });
userSchema.index({ resetHash: 1 }, { sparse: true });

module.exports = mongoose.model("User", userSchema);
