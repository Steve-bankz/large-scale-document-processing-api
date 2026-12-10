const amqp = require("amqplib");
const wait = require("../utils/wait")

let connection;
let publisherChannel;
let consumerChannel
let connectionRecoveryPromise = null;
let publisherChannelRecoveryPromise = null;
let consumerChannelRecoveryPromise = null;
let retryDelay = 1000;
const MAX_RETRY_DELAY = 30000;

const createConnection = async () => {
    connection = await amqp.connect(process.env.RABBITMQ_URL);

    const currentConnection = connection;

    currentConnection.on("error", (error) => {
        console.error("RabbitMQ connection error:", error.message);
    });


    currentConnection.on("close", () => {
        console.log("RabbitMQ connection closed");

        if (connection === currentConnection) {
            connection = null;
            publisherChannel = null;
            consumerChannel = null;

            recoverConnection().catch((error) => {
                console.error("RabbitMQ connection recovery error:", error.message);
            });
        }
    });

    console.log("RabbitMQ connected");

    return currentConnection;
};

const createPublisherChannel = async () => {
    if (!connection) {
        throw new Error("RabbitMQ connection is not available");
    }

    const currentConnection = connection

    const newChannel = await currentConnection.createConfirmChannel();

    if(connection !== currentConnection){
        await newChannel.close().catch(()=>{})
        throw new Error("Connection changed while creating Channel")
    }

    publisherChannel = newChannel;
    
    const currentChannel = publisherChannel

    currentChannel.on("error", (error) => {
        console.error("RabbitMQ channel error:", error.message);
    });


    currentChannel.on("close", () => {
        console.log("RabbitMQ channel closed");

        if (publisherChannel === currentChannel) {
            publisherChannel = null;

            recoverPublisherChannel().catch((error) => {
                console.error("RabbitMQ channel recovery error:", error.message);
            });
        }
    });

    console.log("RabbitMQ channel created");

    return currentChannel;
};

const getPublisherChannel = async () => {
    if (!publisherChannel) {
        await recoverPublisherChannel();
    }

    return publisherChannel;
};

const createConsumerChannel = async () => {
    if (!connection) {
        throw new Error("RabbitMQ connection is not available");
    }

    const currentConnection = connection;

    const newChannel = await currentConnection.createChannel();

    if (connection !== currentConnection) {
        await newChannel.close().catch(() => {});
        throw new Error("Connection changed while creating consumer channel");
    }

    consumerChannel = newChannel;

    const currentChannel = consumerChannel;

    currentChannel.on("error", (error) => {
        console.error("RabbitMQ consumer channel error:", error.message);
    });

    currentChannel.on("close", () => {
        console.log("RabbitMQ consumer channel closed");

        if (consumerChannel === currentChannel) {
            consumerChannel = null;

            recoverConsumerChannel().catch((error) => {
            console.error(
                "RabbitMQ consumer channel recovery error:",
                error.message
            );
        });
        }
    });

    console.log("RabbitMQ consumer channel created");

    return currentChannel;
};

const getConsumerChannel = async () => {
    if (!consumerChannel) {
        await recoverConsumerChannel();
    }

    return consumerChannel;
};

const recoverConnection = async () => {
    if (connectionRecoveryPromise) {
        return connectionRecoveryPromise
    };
    
    connectionRecoveryPromise = (async () => {
        try {
        connection = null;
        publisherChannel = null;
        consumerChannel = null;

        while (true) {
            try {
                console.log("Attempting RabbitMQ connection recovery...");

                if (!connection) {
                    await createConnection();
                }

                if (!publisherChannel) {
                    await createPublisherChannel();
                }
                if (!consumerChannel) {
                    await createConsumerChannel();
                }

                const { declareQueues } = require("./queues");
                await declareQueues();

                const startDocumentConsumer = require("../queues/documentConsumer")
                await startDocumentConsumer()

                console.log("RabbitMQ connection recovery successful");

                retryDelay = 1000;
                break;

            } catch (error) {
                console.error("RabbitMQ connection recovery failed:", error.message);

                await wait(retryDelay);

                retryDelay = Math.min(
                    retryDelay * 2,
                    MAX_RETRY_DELAY
                );
            }
        }

    } finally {
        connectionRecoveryPromise = null;
    }
    })();

    return connectionRecoveryPromise
    
};

const recoverPublisherChannel = async () => {
    if (publisherChannelRecoveryPromise) {
        return publisherChannelRecoveryPromise;
    }

    publisherChannelRecoveryPromise = (async () => {
        try {
            if (connectionRecoveryPromise) {
                await connectionRecoveryPromise;
                return;
            }

            let channelRetryDelay = 1000;

            while (true) {
                if (connectionRecoveryPromise) {
                await connectionRecoveryPromise;
                return;
                }

                try {
                    if (!connection) {
                        await recoverConnection();
                        return;
                    }

                    if (!publisherChannel) {
                        await createPublisherChannel();
                    }

                    if (connectionRecoveryPromise) {
                        await connectionRecoveryPromise;
                        return;
                    }

                    console.log("RabbitMQ channel recovery successful");

                    break;

                } catch (error) {
                    console.error("RabbitMQ channel recovery failed:", error.message);

                    if (!connection) {
                        await recoverConnection();
                        return;
                    }

                    await wait(channelRetryDelay);

                    channelRetryDelay = Math.min(
                        channelRetryDelay * 2,
                        MAX_RETRY_DELAY
                    );
                }
            }

        } finally {
            publisherChannelRecoveryPromise = null;
        }
    })();

    return publisherChannelRecoveryPromise;
};

const recoverConsumerChannel = async () => {
    if (consumerChannelRecoveryPromise) {
        return consumerChannelRecoveryPromise;
    }

    consumerChannelRecoveryPromise = (async () => {
        try {
            if (connectionRecoveryPromise) {
                await connectionRecoveryPromise;
                return
            }

            let channelRetryDelay = 1000;

            while (true) {
                if (connectionRecoveryPromise) {
                    await connectionRecoveryPromise;
                    return;
                }

                try {
                    if (!connection) {
                        await recoverConnection();
                        return
                    }

                    if (!consumerChannel) {
                        await createConsumerChannel();
                    }

                    if (connectionRecoveryPromise) {
                        await connectionRecoveryPromise;
                        return;
                    }

                    const startDocumentConsumer = require("../queues/documentConsumer")
                    await startDocumentConsumer()

                    console.log("RabbitMQ consumer channel recovery successful");

                    break;

                } catch (error) {
                    console.error(
                        "RabbitMQ consumer channel recovery failed:",
                        error.message
                    );

                    if (!connection) {
                        await recoverConnection();
                        return
                    }

                    await wait(channelRetryDelay);

                    channelRetryDelay = Math.min(
                        channelRetryDelay * 2,
                        MAX_RETRY_DELAY
                    );
                }
            }

        } finally {
            consumerChannelRecoveryPromise = null;
        }
    })();

    return consumerChannelRecoveryPromise;
};


module.exports = {
    createConnection,
    createPublisherChannel,
    getPublisherChannel,
    getConsumerChannel,
    createConsumerChannel,
};