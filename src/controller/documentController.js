const Document = require("../models/Document")
const Project = require("../models/Project")
const mongoose = require('mongoose')
const fileUpload = require('../services/uploadServices')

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

        result = await fileUpload(req, document_id)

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

module.exports = { uploadDocument }