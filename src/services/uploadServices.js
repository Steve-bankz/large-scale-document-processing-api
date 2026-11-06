const Busboy = require("busboy")
const path = require("path")
const { pipeline } = require('stream/promises')
const createPdfValidator = require('../streams/pdfValidator')
const createSizeLimiter = require('../streams/sizeLimiter')
const storage = require('../storage/fileStorage')
const fileValidator = require('../validators/fileValidator')
const Document = require("../models/Document")
const createUploadHeartbeat = require("../streams/uploadHeartbeat")

const handleUpload = async (req, document_id) => {
    let fileStorage
    let filepath
    let documentName;
    let multipleFiles = false
    let fileReceived = false
    let busboyFinished = false
    let fileWritten = false
    let settled = false
    let uploadProcessing = false
    let abortProcessing = false
    let originalError
    const uploadController = new AbortController()
    let finalizationStarted = false
    let settleReject;
    let settleResolve;
    let failureHandlingPromise

    const cleanFile = async () => {
        if (!fileStorage) return

        try {
            await fileStorage.cleanup()
        } catch (err) {
            console.error("File Storage Cleanup Failed:", err)
        }
    }

    
    const completeUploadFailure = (error) => {
        if (failureHandlingPromise) {
            return failureHandlingPromise
        }

        if (settled || finalizationStarted) {
            return Promise.resolve()
        }

        originalError = originalError || error

        failureHandlingPromise = (async () => {
            await cleanFile()

            try {
                await Document.findOneAndUpdate(
                    {
                        _id: document_id,
                        status: "UPLOADING"
                    },
                    {
                        $set: {
                            status: "FAILED"
                        }
                    },
                    {
                        runValidators: true
                    }
                )
            } catch (dbErr) {
                console.error(
                    "Failed to mark document as FAILED:",
                    dbErr
                )
            }

            settleReject(originalError)
        })()

        return failureHandlingPromise
    }


    const abortUpload = async ()=>{
        if(settled || finalizationStarted || abortProcessing) return

        abortProcessing = true

        const clientAbortErr = new Error('Client aborted the request')
        clientAbortErr.statusCode = 499

        originalError = originalError || clientAbortErr

        if(uploadProcessing){
            abortUploadController()
            return
        }

        await completeUploadFailure(originalError)
    }

    const abortUploadController = () =>{
        if(!uploadController.signal.aborted){
            uploadController.abort()
        }
    } 

    const pdfValidator = createPdfValidator()
    
    const sizeLimiter = createSizeLimiter()

    const heartbeatTransform = createUploadHeartbeat(document_id, uploadController.signal)

    const busboy = Busboy({headers: req.headers})

    return new Promise ((resolve, reject)=>{
        settleReject = (error)=>{
            if(settled) return

            settled = true

            reject(error)
        }

        settleResolve = (result)=>{
            if(settled) return

            settled = true

            resolve(result)
        }

        const finalizeUpload = async () => {
            let fileFinalized = false
            try{
                if(settled || abortProcessing || originalError) return

                
                await fileStorage.renameFile()
                fileFinalized = true

                filepath = fileStorage.finalFilePath

                const document = await Document.findOneAndUpdate(
                    {
                        _id: document_id,
                        status: "UPLOADING"
                    },
                    {
                        $set: {
                            name: documentName || path.basename(filepath),
                            tempFilePath: null,
                            finalFilePath: filepath,
                            status: "UPLOADED"
                        }
                    },
                    {
                        returnDocument: "after",
                        runValidators: true
                    }
                )

                if(!document){
                    const err = new Error("File finalized, but document status could not be updated")

                    err.statusCode = 409
                    throw err
                }

                settleResolve({ document })
            }catch(err){
                console.error("Upload finalization failed:", err)

                if (!fileFinalized) {
                    await cleanFile()
                    try{
                        await Document.findOneAndUpdate(
                            {
                                _id: document_id,
                                status: "UPLOADING"
                            },
                            {
                                $set: {
                                    status: "FAILED"
                                }
                            },
                            {
                                runValidators: true
                            }
                        )
                    }catch(dbErr){
                        console.error("Failed to mark Document as FAILED:", dbErr)
                    }
                }

                settleReject(err)
            }
        }


        const checkUploadComplete = ()=>{
            if(!busboyFinished) {
                return
            }

            if(!fileReceived){

                const err = new Error("No file found")
                err.statusCode = 400
                void completeUploadFailure(err)
                return  
                
            }

            if(!fileWritten){
                return
            }

            if(multipleFiles){
                void completeUploadFailure( originalError || new Error("One File per Request"))
                return
            }

            if (finalizationStarted || settled || failureHandlingPromise) return

            finalizationStarted = true

            void finalizeUpload()
        }

        busboy.on('field', (fieldname, value) => {
            if(fieldname === "name")
                documentName = value.trim()
        })

        busboy.on('file', async (fieldname, file, info)=>{
            if(abortProcessing){
                file.resume()
                return
            }

            if(fileReceived){

                if(multipleFiles){
                    file.resume()
                    return
                }

                multipleFiles = true

                originalError = new Error("One file per request") 
                originalError.statusCode = 400

                if(uploadProcessing){
                    abortUpload()
                    return
                }

                await completeUploadFailure(originalError)
                return
                
            }

            fileReceived = true

            const extension = path.extname(info.filename).toLowerCase()
            
            const validationError = fileValidator(info, extension)

            if(validationError){
                originalError = originalError || validationError

                file.resume()

                await completeUploadFailure(originalError)
                return
            }
            

            ;(async ()=>{
                try{
                    fileStorage = await storage(extension)

                    if(abortProcessing || settled){
                        await cleanFile()
                        return
                    }

                    const updatedDocument = await Document.findOneAndUpdate(
                        {
                            _id: document_id,
                            status: "UPLOADING"
                        },
                        {
                            $set: {
                                tempFilePath: fileStorage.tempFilePath,
                                finalFilePath: fileStorage.finalFilePath
                            }
                        },
                        {
                            returnDocument: "after",
                            runValidators: true
                        }
                    )

                    if(abortProcessing || settled){
                    await cleanFile()
                    return
                    }

                    if(!updatedDocument){
                        const err = new Error(
                            "Document not found or upload is no longer active"
                        )
                        err.statusCode = 409
                        throw err
                    }

                    console.log("🔥 PIPELINE STARTING")

                    uploadProcessing = true

                    await pipeline(
                        file,
                        pdfValidator,
                        sizeLimiter,
                        heartbeatTransform, 
                        fileStorage.createWriteStream(), 
                        {
                        signal: uploadController.signal
                        }
                    )

                    if (settled) {
                        return
                    }

                    if (abortProcessing || originalError) {
                        await completeUploadFailure(
                            originalError || new Error("Upload cancelled")
                        )
                        return
                    }

                    fileWritten = true
                    checkUploadComplete()
                
                }catch(err){
                    const theError = originalError || err
                    console.error("Upload pipeline failed:", theError)

                    await completeUploadFailure(theError)
                }finally{
                    uploadProcessing = false
                }   
            })()
        })

        busboy.on('finish', ()=>{
            busboyFinished = true

            checkUploadComplete()
        })

        busboy.on('error', async (err)=>{
            originalError = originalError || err

            if(uploadProcessing){
                abortUpload()
                return 
            }

            await completeUploadFailure(originalError)
        })

        req.on('aborted', abortUpload)

        req.socket.on("error", abortUpload)
        

        req.pipe(busboy)

    })

}


module.exports = handleUpload
