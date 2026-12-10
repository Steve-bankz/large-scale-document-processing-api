
const { getPublisherChannel } = require("../config/rabbitmq");
const { DOCUMENT_QUEUE } = require("../config/queues");

const publishDocumentJob = async (documentId) => {
    const channel = await getPublisherChannel();

    const message = {
        documentId,
        task: "EXTRACT_METADATA"
    };

    const messageBuffer = Buffer.from(JSON.stringify(message));

    channel.sendToQueue(DOCUMENT_QUEUE, messageBuffer, {
        persistent: true
    });

    await channel.waitForConfirms()

    console.log("Document processing job confirmed:", documentId);
};

module.exports = {
    publishDocumentJob
};
