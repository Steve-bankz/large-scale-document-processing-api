const { PDFParse } = require("pdf-parse")
const fs = require('fs/promises')

const extractPdfMetadata = async (filepath) => {
    const buffer = await fs.readFile(filepath)

    const parser =  new PDFParse({data: buffer})
    try{
        const result = await parser.getInfo({
            parsePageInfo: true
        })
        const dates = result.getDateNode()

        return {
            pageCount: result.total,
            title: result.info?.Title ?? null,
            author: result.info?.Author ?? null,
            subject: result.info?.Subject ?? null,
            creator: result.info?.Creator?? null,
            producer: result.info?.Producer ?? null,
            creationDate: dates?.CreationDate ?? null,
            modificationDate: dates?.ModDate ?? null
        }
    }finally{
        await parser.destroy()
    }
}

module.exports = extractPdfMetadata