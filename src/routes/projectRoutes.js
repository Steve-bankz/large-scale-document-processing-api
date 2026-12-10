const express = require("express")
const {createProject, getProject, getProjects} = require("../controller/projectController")
const authMiddleware = require("../middleware/authMiddleware")

const router = express.Router()

router.post("/", authMiddleware, createProject)
router.get("/", authMiddleware, getProjects)
router.get('/:projectId', authMiddleware, getProject)

module.exports = router