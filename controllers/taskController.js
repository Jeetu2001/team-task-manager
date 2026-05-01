const mongoose = require("mongoose");

const asyncHandler = require("../middleware/asyncHandler");
const Task = require("../models/Task");
const Project = require("../models/Project");
const ProjectMember = require("../models/ProjectMember");
const User = require("../models/User");

const parseDueDate = (dueDate) => {
  if (typeof dueDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    return null;
  }

  const [year, month, day] = dueDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999));
};

const getAccessibleProjectIds = async (user) => {
  if (user.role === "Admin") {
    return null;
  }

  return ProjectMember.distinct("projectId", {
    userId: user._id,
  });
};

const getTaskQuery = async (user, filters = {}) => {
  const query = {};
  const accessibleProjectIds = await getAccessibleProjectIds(user);

  if (accessibleProjectIds !== null) {
    query.projectId = { $in: accessibleProjectIds };
  }

  if (filters.projectId) {
    if (!mongoose.Types.ObjectId.isValid(filters.projectId)) {
      throw new Error("Invalid project id.");
    }

    query.projectId =
      accessibleProjectIds === null
        ? filters.projectId
        : { $in: accessibleProjectIds.filter((id) => id.toString() === filters.projectId) };
  }

  if (filters.status) {
    if (!["todo", "in-progress", "done"].includes(filters.status)) {
      throw new Error("Status must be todo, in-progress, or done.");
    }

    query.status = filters.status;
  }

  if (filters.assignedTo) {
    if (!mongoose.Types.ObjectId.isValid(filters.assignedTo)) {
      throw new Error("Invalid assigned user id.");
    }

    query.assignedTo = filters.assignedTo;
  }

  if (filters.overdue === "true") {
    query.dueDate = { $lt: new Date() };

    if (filters.status) {
      if (filters.status === "done") {
        query.projectId = { $in: [] };
      } else {
        query.status = filters.status;
      }
    } else {
      query.status = { $ne: "done" };
    }
  }

  return query;
};

const getTasks = asyncHandler(async (req, res) => {
  let query;

  try {
    query = await getTaskQuery(req.user, req.query);
  } catch (error) {
    res.status(400);
    throw error;
  }

  const tasks = await Task.find(query)
    .populate("assignedTo", "name email role")
    .populate("projectId", "name")
    .sort({ dueDate: 1, createdAt: -1 })
    .lean();

  res.json(
    tasks.map((task) => ({
      _id: task._id.toString(),
      title: task.title,
      description: task.description,
      status: task.status,
      dueDate: task.dueDate,
      assignedTo: task.assignedTo
        ? {
            _id: task.assignedTo._id.toString(),
            name: task.assignedTo.name,
            email: task.assignedTo.email,
            role: task.assignedTo.role,
          }
        : null,
      projectId: task.projectId
        ? {
            _id: task.projectId._id.toString(),
            name: task.projectId.name,
          }
        : null,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
    }))
  );
});

const createTask = asyncHandler(async (req, res) => {
  const { title, description = "", assignedTo, projectId, status = "todo", dueDate } = req.body;

  if (!title || !assignedTo || !projectId || !dueDate) {
    res.status(400);
    throw new Error("Title, assigned user, project, and due date are required.");
  }

  if (
    !mongoose.Types.ObjectId.isValid(assignedTo) ||
    !mongoose.Types.ObjectId.isValid(projectId)
  ) {
    res.status(400);
    throw new Error("Invalid assigned user id or project id.");
  }

  const normalizedDueDate = parseDueDate(dueDate);

  if (!normalizedDueDate) {
    res.status(400);
    throw new Error("Due date must be in YYYY-MM-DD format.");
  }

  if (!["todo", "in-progress", "done"].includes(status)) {
    res.status(400);
    throw new Error("Status must be todo, in-progress, or done.");
  }

  const [project, assignee, membership] = await Promise.all([
    Project.findById(projectId),
    User.findById(assignedTo).select("-password"),
    ProjectMember.findOne({
      projectId,
      userId: assignedTo,
    }),
  ]);

  if (!project) {
    res.status(404);
    throw new Error("Project not found.");
  }

  if (!assignee) {
    res.status(404);
    throw new Error("Assigned user not found.");
  }

  if (!membership) {
    res.status(400);
    throw new Error("Assigned user must be a member of the selected project.");
  }

  const task = await Task.create({
    title: title.trim(),
    description: description.trim(),
    assignedTo,
    projectId,
    status,
    dueDate: normalizedDueDate,
  });

  const populatedTask = await Task.findById(task._id)
    .populate("assignedTo", "name email role")
    .populate("projectId", "name")
    .lean();

  res.status(201).json({
    _id: populatedTask._id.toString(),
    title: populatedTask.title,
    description: populatedTask.description,
    status: populatedTask.status,
    dueDate: populatedTask.dueDate,
    assignedTo: {
      _id: populatedTask.assignedTo._id.toString(),
      name: populatedTask.assignedTo.name,
      email: populatedTask.assignedTo.email,
      role: populatedTask.assignedTo.role,
    },
    projectId: {
      _id: populatedTask.projectId._id.toString(),
      name: populatedTask.projectId.name,
    },
    createdAt: populatedTask.createdAt,
    updatedAt: populatedTask.updatedAt,
  });
});

const updateTask = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400);
    throw new Error("Invalid task id.");
  }

  const task = await Task.findById(id);

  if (!task) {
    res.status(404);
    throw new Error("Task not found.");
  }

  const accessibleProjectIds = await getAccessibleProjectIds(req.user);
  const hasAccess =
    accessibleProjectIds === null ||
    accessibleProjectIds.some(
      (projectId) => projectId.toString() === task.projectId.toString()
    );

  if (!hasAccess) {
    res.status(403);
    throw new Error("You do not have access to this task.");
  }

  if (req.user.role === "Member") {
    const isAssignedToCurrentUser = task.assignedTo.toString() === req.user._id.toString();
    const onlyStatusProvided = Object.keys(req.body).every((field) => field === "status");

    if (!isAssignedToCurrentUser || !onlyStatusProvided) {
      res.status(403);
      throw new Error("Members can only update the status of their own tasks.");
    }

    if (!["todo", "in-progress", "done"].includes(req.body.status)) {
      res.status(400);
      throw new Error("Status must be todo, in-progress, or done.");
    }

    task.status = req.body.status;
    await task.save();
  } else {
    const updates = {};

    if (req.body.title !== undefined) {
      if (typeof req.body.title !== "string" || req.body.title.trim().length < 2) {
        res.status(400);
        throw new Error("Task title must be at least 2 characters.");
      }
      updates.title = req.body.title.trim();
    }

    if (req.body.description !== undefined) {
      updates.description = String(req.body.description).trim();
    }

    if (req.body.status !== undefined) {
      if (!["todo", "in-progress", "done"].includes(req.body.status)) {
        res.status(400);
        throw new Error("Status must be todo, in-progress, or done.");
      }
      updates.status = req.body.status;
    }

    if (req.body.dueDate !== undefined) {
      const normalizedDueDate = parseDueDate(req.body.dueDate);

      if (!normalizedDueDate) {
        res.status(400);
        throw new Error("Due date must be in YYYY-MM-DD format.");
      }

      updates.dueDate = normalizedDueDate;
    }

    if (req.body.assignedTo !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(req.body.assignedTo)) {
        res.status(400);
        throw new Error("Invalid assigned user id.");
      }

      const membership = await ProjectMember.findOne({
        projectId: task.projectId,
        userId: req.body.assignedTo,
      });

      if (!membership) {
        res.status(400);
        throw new Error("Assigned user must be a project member.");
      }

      updates.assignedTo = req.body.assignedTo;
    }

    Object.assign(task, updates);
    await task.save();
  }

  const updatedTask = await Task.findById(id)
    .populate("assignedTo", "name email role")
    .populate("projectId", "name")
    .lean();

  res.json({
    _id: updatedTask._id.toString(),
    title: updatedTask.title,
    description: updatedTask.description,
    status: updatedTask.status,
    dueDate: updatedTask.dueDate,
    assignedTo: {
      _id: updatedTask.assignedTo._id.toString(),
      name: updatedTask.assignedTo.name,
      email: updatedTask.assignedTo.email,
      role: updatedTask.assignedTo.role,
    },
    projectId: {
      _id: updatedTask.projectId._id.toString(),
      name: updatedTask.projectId.name,
    },
    createdAt: updatedTask.createdAt,
    updatedAt: updatedTask.updatedAt,
  });
});

const deleteTask = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400);
    throw new Error("Invalid task id.");
  }

  const task = await Task.findById(id);

  if (!task) {
    res.status(404);
    throw new Error("Task not found.");
  }

  await Task.deleteOne({ _id: id });

  res.json({
    message: "Task deleted successfully.",
  });
});

module.exports = {
  getTasks,
  createTask,
  updateTask,
  deleteTask,
};
