
const { getConsumerChannel } = require("../config/rabbitmq");
const { DOCUMENT_QUEUE } = require("../config/queues");
const processDocument = require("../worker/documentWorker");

const startDocumentConsumer = async () => {
    const channel = await getConsumerChannel();

    await channel.consume(
        DOCUMENT_QUEUE,
        async (message) => {
            if (!message) {
                return;
            }

            try {
                const { documentId } = JSON.parse(
                    message.content.toString()
                );

                await processDocument(documentId);

                channel.ack(message);

                console.log("Document processing completed:", documentId);

            } catch (error) {
                console.error("Document consumer failed:", error.message);

                channel.nack(message, false, false);
            }
        },
        {
            noAck: false
        }
    );

    console.log("Document consumer started");
};

module.exports = startDocumentConsumer;
