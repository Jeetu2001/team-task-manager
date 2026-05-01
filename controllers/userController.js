const asyncHandler = require("../middleware/asyncHandler");
const User = require("../models/User");
const ProjectMember = require("../models/ProjectMember");

const getUsers = asyncHandler(async (req, res) => {
  let query = {};

  if (req.user.role === "Member") {
    const accessibleProjectIds = await ProjectMember.distinct("projectId", {
      userId: req.user._id,
    });

    const accessibleUserIds = await ProjectMember.distinct("userId", {
      projectId: { $in: accessibleProjectIds },
    });

    query = {
      _id: { $in: accessibleUserIds },
    };
  }

  const users = await User.find(query)
    .select("name email role")
    .sort({ name: 1 })
    .lean();

  res.json(
    users.map((user) => ({
      _id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
    }))
  );
});

module.exports = {
  getUsers,
};
