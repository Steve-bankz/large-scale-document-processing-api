
const { Transform } = require("stream")
const Document = require("../models/Document")

const waitBeforeRetry = (delayMs, signal) => {
    return new Promise((resolve, reject) =>{ 
        if(signal.aborted){
            const err = new Error("Upload Aborted")
            err.code = "UPLOAD_ABORTED" 
            reject(err)
            return
        }

        const timer = setTimeout(()=>{
            signal.removeEventListener("abort", onAbort)
            resolve()
        }, delayMs)

        const onAbort = ()=>{
            clearTimeout(timer)
            signal.removeEventListener("abort", onAbort)
            const err = new Error("Upload Aborted")
            err.code = "UPLOAD_ABORTED" 
            reject(err)
        }

        signal.addEventListener("abort", onAbort, { once: true })
    })
}

const createUploadHeartbeat = (
    document_id,
    signal,
    { intervalMs = 5000, maxRetries = 2 } = {}
) => {
    let lastHeartbeat = 0

    const updateHeartbeat = async () => {
        let attempt = 0

        while (true) {
            try {

                if (signal.aborted) {
                const err = new Error("Upload aborted")
                err.code = "UPLOAD_ABORTED"
                throw err
                }

                const document = await Document.findOneAndUpdate(
                    {
                        _id: document_id,
                        status: "UPLOADING"
                    },
                    {
                        $set: {
                            uploadHeartbeat: new Date()
                        }
                    },
                    {
                        returnDocument: "after"
                    }
                )

                if (!document) {
                    const err = new Error(
                        "Upload is no longer active; heartbeat update rejected"
                    )

                    err.code = "UPLOAD_NOT_ACTIVE"

                    throw err
                }

                lastHeartbeat = Date.now()
                return
            } catch (err) {
                if (err.code === "UPLOAD_NOT_ACTIVE" || err.code === "UPLOAD_ABORTED" || attempt >= maxRetries) {
                    throw err
                }

                attempt += 1
                await waitBeforeRetry(250 * attempt, signal)
            }
        }
    }

    return new Transform({
        transform(chunk, encoding, callback) {
            const now = Date.now()

            if (signal.aborted) {
            const err = new Error("Upload aborted")
            err.code = "UPLOAD_ABORTED"
            callback(err)
            return
            }

            if (now - lastHeartbeat < intervalMs) {
                callback(null, chunk)
                return
            }

            updateHeartbeat()
                .then(() => callback(null, chunk))
                .catch(callback)
        }
    })
}

module.exports = createUploadHeartbeat
