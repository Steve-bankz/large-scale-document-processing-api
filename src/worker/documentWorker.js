const Document = require("../models/Document")
const extractPdfMetadata = require("../services/pdfMetadataService")

const processDocument = async (documentId) => {
    let document 

    try{
        document = await Document.findOneAndUpdate(
            {
                _id: documentId,
                status: "UPLOADED"
            },
            {
                $set: {
                    status: "PROCESSING"
                }
            },
            {
                returnDocument: "after"
            }
        )

        if(!document){
            return
        }

        const metaData = await extractPdfMetadata(document.finalFilePath)

        await Document.findOneAndUpdate(
            {
                _id: documentId,
                status: "PROCESSING"
            },
            {
                $set: {
                    pdfMetadata: metaData,
                    status: "COMPLETED"
                }
            },
            {
                returnDocument: "after"
            }
        )
    }catch(err){
        console.error("Document Processing Failed:", err)

        if(document){
            try{
                await Document.updateOne(
                {
                    _id: documentId,
                    status: "PROCESSING"
                },
                {
                    $set: {
                        status: "FAILED"
                    }
                }
            )
            }catch(updateError){
                console.log("Failed to update document status:", updateError)
            }    
        }
        throw err
    }
}

module.exports = processDocument