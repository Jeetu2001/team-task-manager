const mongoose = require("mongoose");

const asyncHandler = require("../middleware/asyncHandler");
const Project = require("../models/Project");
const ProjectMember = require("../models/ProjectMember");
const Task = require("../models/Task");
const User = require("../models/User");

const mapProjectPayload = (project, membersByProjectId, taskSummaryByProjectId) => {
  const projectId = project._id.toString();
  const summary =
    taskSummaryByProjectId.get(projectId) || {
      total: 0,
      completed: 0,
      pending: 0,
      overdue: 0,
    };

  return {
    _id: projectId,
    name: project.name,
    createdAt: project.createdAt,
    createdBy: project.createdBy
      ? {
          _id: project.createdBy._id.toString(),
          name: project.createdBy.name,
          email: project.createdBy.email,
          role: project.createdBy.role,
        }
      : null,
    members: membersByProjectId.get(projectId) || [],
    taskSummary: summary,
  };
};

const getAccessibleProjectIds = async (user) => {
  if (user.role === "Admin") {
    return null;
  }

  return ProjectMember.distinct("projectId", {
    userId: user._id,
  });
};

const getProjects = asyncHandler(async (req, res) => {
  const accessibleProjectIds = await getAccessibleProjectIds(req.user);
  const projectQuery =
    accessibleProjectIds === null ? {} : { _id: { $in: accessibleProjectIds } };

  const projects = await Project.find(projectQuery)
    .populate("createdBy", "name email role")
    .sort({ createdAt: -1 })
    .lean();

  const projectIds = projects.map((project) => project._id);

  if (projectIds.length === 0) {
    return res.json([]);
  }

  const [memberships, taskSummary] = await Promise.all([
    ProjectMember.find({ projectId: { $in: projectIds } })
      .populate("userId", "name email role")
      .lean(),
    Task.aggregate([
      {
        $match: {
          projectId: { $in: projectIds },
        },
      },
      {
        $group: {
          _id: "$projectId",
          total: { $sum: 1 },
          completed: {
            $sum: {
              $cond: [{ $eq: ["$status", "done"] }, 1, 0],
            },
          },
          pending: {
            $sum: {
              $cond: [{ $ne: ["$status", "done"] }, 1, 0],
            },
          },
          overdue: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ["$status", "done"] },
                    { $lt: ["$dueDate", new Date()] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
  ]);

  const membersByProjectId = memberships.reduce((map, membership) => {
    const projectId = membership.projectId.toString();
    const currentMembers = map.get(projectId) || [];

    currentMembers.push({
      _id: membership.userId._id.toString(),
      name: membership.userId.name,
      email: membership.userId.email,
      role: membership.userId.role,
      projectRole: membership.role,
    });

    map.set(projectId, currentMembers);
    return map;
  }, new Map());

  const taskSummaryByProjectId = taskSummary.reduce((map, projectSummary) => {
    map.set(projectSummary._id.toString(), {
      total: projectSummary.total,
      completed: projectSummary.completed,
      pending: projectSummary.pending,
      overdue: projectSummary.overdue,
    });
    return map;
  }, new Map());

  res.json(
    projects.map((project) =>
      mapProjectPayload(project, membersByProjectId, taskSummaryByProjectId)
    )
  );
});

const createProject = asyncHandler(async (req, res) => {
  const { name } = req.body;

  if (!name || name.trim().length < 2) {
    res.status(400);
    throw new Error("Project name must be at least 2 characters.");
  }

  const project = await Project.create({
    name: name.trim(),
    createdBy: req.user._id,
  });

  await ProjectMember.create({
    projectId: project._id,
    userId: req.user._id,
    role: "Admin",
  });

  const populatedProject = await Project.findById(project._id)
    .populate("createdBy", "name email role")
    .lean();

  res.status(201).json({
    _id: populatedProject._id.toString(),
    name: populatedProject.name,
    createdAt: populatedProject.createdAt,
    createdBy: {
      _id: populatedProject.createdBy._id.toString(),
      name: populatedProject.createdBy.name,
      email: populatedProject.createdBy.email,
      role: populatedProject.createdBy.role,
    },
    members: [
      {
        _id: req.user._id.toString(),
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        projectRole: "Admin",
      },
    ],
    taskSummary: {
      total: 0,
      completed: 0,
      pending: 0,
      overdue: 0,
    },
  });
});

const deleteProject = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400);
    throw new Error("Invalid project id.");
  }

  const project = await Project.findById(id);

  if (!project) {
    res.status(404);
    throw new Error("Project not found.");
  }

  await Promise.all([
    Project.deleteOne({ _id: id }),
    ProjectMember.deleteMany({ projectId: id }),
    Task.deleteMany({ projectId: id }),
  ]);

  res.json({
    message: "Project deleted successfully.",
  });
});

const updateProjectMembers = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { userId, action = "add" } = req.body;

  if (!["add", "remove"].includes(action)) {
    res.status(400);
    throw new Error("Action must be add or remove.");
  }

  if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(userId)) {
    res.status(400);
    throw new Error("Invalid project id or user id.");
  }

  const [project, user] = await Promise.all([
    Project.findById(id),
    User.findById(userId).select("-password"),
  ]);

  if (!project) {
    res.status(404);
    throw new Error("Project not found.");
  }

  if (!user) {
    res.status(404);
    throw new Error("User not found.");
  }

  if (action === "remove") {
    if (project.createdBy.toString() === userId) {
      res.status(400);
      throw new Error("The project creator cannot be removed.");
    }

    const assignedTaskCount = await Task.countDocuments({
      projectId: id,
      assignedTo: userId,
    });

    if (assignedTaskCount > 0) {
      res.status(400);
      throw new Error(
        "Reassign or delete this user's tasks before removing them from the project."
      );
    }

    await ProjectMember.deleteOne({
      projectId: id,
      userId,
    });

    res.json({
      message: "Member removed successfully.",
    });
    return;
  }

  const existingMembership = await ProjectMember.findOne({
    projectId: id,
    userId,
  });

  if (existingMembership) {
    res.status(409);
    throw new Error("User is already a member of this project.");
  }

  await ProjectMember.create({
    projectId: id,
    userId,
    role: user.role,
  });

  res.status(201).json({
    message: "Member added successfully.",
  });
});

module.exports = {
  getProjects,
  createProject,
  deleteProject,
  updateProjectMembers,
};
