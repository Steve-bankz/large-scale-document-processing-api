const Document = require("../models/Document")
const Project = require("../models/Project")
const mongoose = require('mongoose')
const fileUpload = require('../services/uploadServices')
const { publishDocumentJob } = require("../services/messagePublisher")
const uploadDocument = async (req, res) => {
    const projectId = req.params.projectId

    try{
        const validId = mongoose.Types.ObjectId.isValid(projectId)

        if(!validId){
            return res.status(400).json({
                message: "Project Id is invalid"
            })
        }

        const project = await Project.findOne({
            _id: projectId,
            userId: req.user.userId
        })

        if(!project)
            return res.status(404).json({
        message: "Doesn't exist or does not belong to user"
        })

        const initUpload = await Document.create({
            userId: req.user.userId,
            projectId,
            status: "UPLOADING",
        })

        const document_id = initUpload._id

        const result = await fileUpload(req, document_id)

        publishDocumentJob(document_id).catch((error) => {
            console.error("Document Job Publishing failed:", error)
        })

        const document = result.document

        return res.status(201).json({
            document
        })
        
    }catch(err){
        console.log(err)
        const statusCode = err.statusCode || 500

        return res.status(statusCode).json({
            message: statusCode === 500
            ? "Internal Server Error"
            : err.message
        })
    }

}

const getDocuments = async ( req, res ) => {
    const projectId = req.params.projectId

    try{
        const validId = mongoose.Types.ObjectId.isValid(projectId)

        if(!validId){
            return res.status(400).json({
                message: "Project Id is invalid"
            })
        }

        const project = await Project.findOne({
            _id: projectId,
            userId: req.user.userId 
        })

        if(!project){
            return res.status(404).json({
                message: "Doesn't exist or Does not belong to user"
            })
        }

        const documents = await Document.find({
            projectId,
            userId: req.user.userId
            }
        )

        return res.status(200).json({
            documents
        })
    }catch(error){
        console.error("Failed to retrieve documents:", error)

        return res.status(500).json({
            message: "Internal Server Error"
        })
    }

}

const getDocument = async (req, res) => {
    const projectId = req.params.projectId
    const documentId = req.params.documentId

    try{
        const validProId = mongoose.Types.ObjectId.isValid(projectId)
        const validDocId = mongoose.Types.ObjectId.isValid(documentId)

        if(!validProId){
            return res.status(400).json({
                message: "Project Id is invalid"
            })
        }
        if(!validDocId){
            return res.status(400).json({
                message: "Document Id is invalid"
            })
        }

        const project = await Project.findOne({
            _id: projectId,
            userId: req.user.userId 
        })

        if(!project){
            return res.status(404).json({
                message: "Doesn't exist or Does not belong to user"
            })
        }

        const document = await Document.findOne({
            _id: documentId,
            projectId,
            userId: req.user.userId
        })

        if(!document){
            return res.status(404).json({
                message: "Document not found"
            })
        }

        return res.status(200).json({
            document
        })
    }catch(error){
        console.error("Failed to retrieve document:", error)

        return res.status(500).json({
            message: "Internal Server Error"
        })
    }
}

module.exports = { uploadDocument, getDocuments, getDocument }