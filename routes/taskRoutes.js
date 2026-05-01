const express = require("express");

const {
  getTasks,
  createTask,
  updateTask,
  deleteTask,
} = require("../controllers/taskController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get("/", getTasks);
router.post("/", authorizeRoles("Admin"), createTask);
router.put("/:id", updateTask);
router.delete("/:id", authorizeRoles("Admin"), deleteTask);

module.exports = router;
