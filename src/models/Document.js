const mongoose = require("mongoose")

const pdfMetadataSchema = new mongoose.Schema({
    pageCount: Number,
    title: String,
    author: String,
    subject: String,
    creator: String,
    producer: String,
    creationDate: Date,
    modificationDate: Date
}, ({_id: false}))

const documentSchema = new mongoose.Schema({
    name: {
        type: String,
    },

    tempFilePath: {
        type: String,
        default: null
    },

    finalFilePath: {
        type: String,
        default: null
    },

    projectId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Project',
        required: true
    },

    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },

    pdfMetadata: {
        type: pdfMetadataSchema,
        default: null
    },

    status: {
        type: String,
        enum: [
            "UPLOADING",
            "UPLOADED",
            "PROCESSING",
            "COMPLETED",
            "FAILED"
        ],
        default: "UPLOADING",
        required: true
    },

    uploadHeartbeat: {
        type: Date,
        default: Date.now
    }
},

{
    timestamps: true
}

)

module.exports = mongoose.model('Document', documentSchema)