const Project = require("../models/Project")
const mongoose = require("mongoose")

const createProject = async (req, res) => {
    try{
    const projectName = req.body.name
    const userId = req.user.userId

    if(!projectName){
        return res.status(400).json({
            message: " Name is required"
        })
    }

    const project = new Project({
        name: projectName,
        userId: userId
    })

    await project.save()
    res.status(201).json({project})
}catch(err){
    res.status(500).json({message: err.message})
}

}

const getProjects = async ( req, res ) => {
    try{
        const projects = await Project.find({
            userId: req.user.userId
        })

        return res.status(200).json({
            projects
        })
    }catch(error){
        console.error("Failed to retrieve Projects:", error)

        return res.status(500).json({
            message: "Internal Server Error"
        })
    }
}

const getProject = async (req, res) => {
    const projectId = req.params.projectId

    try{
        const validProId = mongoose.Types.ObjectId.isValid(projectId)

        if(!validProId){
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
                message: "Project not Found"
            })
        }

        return res.status(200).json({
            project
        })
    }catch(error){
        console.error("Failed to retrieve Project:", error)

        return res.status(500).json({
            message: "Internal Server Error"
        })
    }
}

module.exports = { createProject, getProjects, getProject  }
