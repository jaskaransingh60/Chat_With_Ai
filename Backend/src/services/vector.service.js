const { Pinecone } = require("@pinecone-database/pinecone");

const pc = new Pinecone({
  apiKey: process.env.PINECONE_API_KEY,
});

const aiChatAppIndex = pc.Index("ai-chatapp");

// ----------------------------
// CREATE MEMORY  (UPSERT)
// ----------------------------
async function createMemory({ vectors, metadata, messageId }) {
  await aiChatAppIndex.upsert([
    {
      id: String(messageId),
      values: vectors,
      metadata: {
        user: String(metadata.userId),     // FIX: correct user
        chat: String(metadata.chatId),     // FIX: real chat id
        text: metadata.text || ""
      },
    },
  ]);
}



// ----------------------------
// QUERY MEMORY  (SEARCH)
// ----------------------------
async function queryMemory({ queryVector, limit = 5, metadata }) {
  return (
    await aiChatAppIndex.query({
      vector: queryVector,
      topK: limit,
      filter: {
        user: String(metadata.userId),   // Filter only that user
        chat: String(metadata.chatId),   // Filter only that chat
      },
      includeMetadata: true,
    })
  ).matches;
}

module.exports = { createMemory, queryMemory };
