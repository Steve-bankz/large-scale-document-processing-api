const dotenv = require("dotenv")
dotenv.config()
const connect = require("./src/config/db")
const app = require("./src/app")
const { createConnection, createPublisherChannel, createConsumerChannel } = require("./src/config/rabbitmq")
const { declareQueues } = require("./src/config/queues")
const startDocumentConsumer = require("./src/queues/documentConsumer")

const PORT = process.env.PORT || 3000

const startServer = async ()=>{
    await connect()

    await createConnection()

    await createPublisherChannel()

    await createConsumerChannel()

    await declareQueues()

    await startDocumentConsumer()

    app.listen(PORT, '0.0.0.0', ()=>{
    console.log(`app listening on http://localhost:${PORT}`)
})
}


startServer().catch((error) => {
    console.error("Server start up failed:", error.message)

    process.exit(1)
})