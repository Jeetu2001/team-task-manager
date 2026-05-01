const asyncHandler = require("../middleware/asyncHandler");
const generateToken = require("../config/generateToken");
const User = require("../models/User");

const buildAuthResponse = (user) => ({
  token: generateToken(user),
  user: {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
  },
});

const signup = asyncHandler(async (req, res) => {
  const { name, email, password, role, adminSecret } = req.body;

  if (!name || !email || !password) {
    res.status(400);
    throw new Error("Name, email, and password are required.");
  }

  const normalizedRole = role === "Admin" ? "Admin" : "Member";

  if (normalizedRole === "Admin") {
    if (!process.env.ADMIN_REGISTRATION_SECRET) {
      res.status(500);
      throw new Error("ADMIN_REGISTRATION_SECRET is not configured.");
    }

    if (adminSecret !== process.env.ADMIN_REGISTRATION_SECRET) {
      res.status(403);
      throw new Error("Admin registration secret is invalid.");
    }
  }

  const existingUser = await User.findOne({ email: email.toLowerCase().trim() });

  if (existingUser) {
    res.status(409);
    throw new Error("An account with this email already exists.");
  }

  const user = await User.create({
    name: name.trim(),
    email: email.toLowerCase().trim(),
    password,
    role: normalizedRole,
  });

  res.status(201).json(buildAuthResponse(user));
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400);
    throw new Error("Email and password are required.");
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() });

  if (!user) {
    res.status(401);
    throw new Error("Invalid email or password.");
  }

  const passwordMatches = await user.comparePassword(password);

  if (!passwordMatches) {
    res.status(401);
    throw new Error("Invalid email or password.");
  }

  res.json(buildAuthResponse(user));
});

module.exports = {
  signup,
  login,
};
