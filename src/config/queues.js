
const { getPublisherChannel } = require("./rabbitmq");

const DOCUMENT_QUEUE = "document_processing";

const declareQueues = async () => {
    const channel = await getPublisherChannel();

    await channel.assertQueue(DOCUMENT_QUEUE, {
        durable: true
    });

    console.log(`Queue declared: ${DOCUMENT_QUEUE}`);
};

module.exports = {
    declareQueues,
    DOCUMENT_QUEUE
};
