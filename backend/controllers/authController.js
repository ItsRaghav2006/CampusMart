const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const sendEmail = require("../utils/sendEmail");


// Register
exports.registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    //Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email)) {
      return res.status(400).json({
        message: "Please enter a valid email address"
      });
    }

    //Check if user already exists
    const userExists = await User.findOne({ email });

    if (userExists) {
      return res.status(400).json({
        message: "User already exists"
      });
    }

    //Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    //Create user
    const user = await User.create({
      name,
      email,
      password: hashedPassword
    });

    //Send welcome email
    const welcomeHTML = `
      <div style="font-family:Arial; background:#f4f6f8; padding:40px;">
        <div style="max-width:600px; margin:auto; background:white; padding:30px; border-radius:10px; text-align:center;">
          
          <h2 style="color:#4CAF50;">Welcome to CampusMart 🎉</h2>

          <p>Hello <b>${name}</b>,</p>

          <p>Your account has been successfully created.</p>

          <p>You can now buy and sell products within your campus marketplace.</p>

          <a href="http://localhost:5173/products"
            style="display:inline-block;
            margin-top:20px;
            background:#4CAF50;
            color:white;
            padding:12px 25px;
            text-decoration:none;
            border-radius:5px;">
            Explore Products
          </a>

          <p style="margin-top:30px; font-size:12px; color:gray;">
            CampusMart Marketplace
          </p>

        </div>
      </div>
    `;

    await sendEmail(
      email,
      "Welcome to CampusMart 🎉",
      welcomeHTML
    );

    //Send response (without password)
    res.status(201).json({
      message: "User registered successfully",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email
      }
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Login
exports.loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: "User not found" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid password" });
    }

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    res.json({
      message: "Login successful",
      token,
      user,
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET PROFILE
exports.getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("-password");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json(user);

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


// UPDATE PROFILE
exports.updateUserProfile = async (req, res) => {
  console.log("BODY:", req.body);
console.log("FILE:", req.file);
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    user.name = req.body.name || user.name;
    user.phone = req.body.phone || user.phone;

    if (req.body.password) {
      user.password = req.body.password;
    }

    if (req.file) {
      user.profile_image = req.file.path;
    }

    const updatedUser = await user.save();

    res.json({
      message: "Profile updated successfully",
      user: {
        _id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
        profile_image: updatedUser.profile_image
      }
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ADMIN - GET ALL USERS
exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.find()
      .select("-password")
      .sort({ createdAt: -1 });

    res.json(users);

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (req.user._id.toString() === req.params.id) {
      return res.status(400).json({ message: "You cannot delete yourself" });
    }

    await user.deleteOne();

    res.json({ message: "User deleted successfully" });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.makeAdmin = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    user.role = "admin";
    await user.save();

    res.json({ message: "User promoted to admin" });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};