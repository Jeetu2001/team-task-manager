const express = require("express");

const {
  getProjects,
  createProject,
  deleteProject,
  updateProjectMembers,
} = require("../controllers/projectController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get("/", getProjects);
router.post("/", authorizeRoles("Admin"), createProject);
router.delete("/:id", authorizeRoles("Admin"), deleteProject);
router.post("/:id/add-member", authorizeRoles("Admin"), updateProjectMembers);

module.exports = router;
