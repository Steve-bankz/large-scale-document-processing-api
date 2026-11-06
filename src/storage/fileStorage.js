const { v4: uuidv4 } = require("uuid")
const path = require("path")
const fs = require("fs")

const createFileStorage = async (extension) => {
    let finalized = false
    let writeStreamCreated = false

    await fs.promises.mkdir(
        path.join("uploads", "temp"),
        { recursive: true }
    )

    await fs.promises.mkdir("uploads", { recursive: true })

    const uniqueId = uuidv4()

    const tempFilePath = path.join(
        "uploads",
        "temp",
        `${uniqueId}.uploading`
    )

    const finalFilePath = path.join(
        "uploads",
        `${uniqueId}${extension}`
    )

    const createWriteStream = () => {
        if (writeStreamCreated) {
            throw new Error("Write stream has already been created")
        }

        writeStream = fs.createWriteStream(tempFilePath, {
            flags: "wx"
        })

        writeStreamCreated = true

        return writeStream
    }

    const renameFile = async () => {
        if (finalized) {
            throw new Error("File has already been finalized")
        }

        await fs.promises.rename(tempFilePath, finalFilePath)
        finalized = true
    }

    const cleanup = async () => {
        if (finalized) return

        try {
            await fs.promises.unlink(tempFilePath)
        } catch (err) {
            if (err.code !== "ENOENT") {
                throw err
            }
        }
    }

    return {
        tempFilePath,
        finalFilePath,
        createWriteStream,
        renameFile,
        cleanup
    }
}

module.exports = createFileStorage
