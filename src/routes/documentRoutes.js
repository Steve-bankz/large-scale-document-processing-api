const express = require("express")
const authMiddleware = require("../middleware/authMiddleware")
const { uploadDocument, getDocument, getDocuments } = require("../controller/documentController")

const router = express.Router()

router.post('/:projectId/documents', authMiddleware, uploadDocument)
router.get('/:projectId/documents', authMiddleware, getDocuments)
router.get('/:projectId/documents/:documentId', authMiddleware, getDocument)

module.exports = router