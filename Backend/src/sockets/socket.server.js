const { Server } = require("socket.io");
const cookie = require("cookie");
const jwt = require("jsonwebtoken");
const userModel = require("../models/user.model.js");
const aiService = require("../services/ai.service.js");
const messageModel = require("../models/message.model.js");
const { createMemory, queryMemory } = require("../services/vector.service.js");

function initsocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: "http://localhost:5173",
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    const cookies = cookie.parse(socket.handshake.headers?.cookie || "");
    if (!cookies.token) {
      next(new Error("Authentication error: Not Token provided"));
    }

    try {
      const decoded = jwt.verify(cookies.token, process.env.JWT_SECRET);
      const user = await userModel.findById(decoded.userId);
      socket.user = user;
      next();
    } catch (error) {
      next(new Error("Authentication error: Invalid Token"));
    }
  });

  io.on("connection", (socket) => {
    socket.on("ai-message", async (messagePayload) => {
      console.log(messagePayload);

      const message = await messageModel.create({
        chat: messagePayload.Chat,
        content: messagePayload.content,
        user: socket.user._id,
        role: "user",
      });

      const vectors = await aiService.generateVector(messagePayload.content);

      const memory = await queryMemory({
        queryVector: vectors,
        limit: 5,
        metadata: {
          userId: socket.user._id,
          chatId: messagePayload.Chat,
        },
      });

      await createMemory({
        vectors,
        messageId: message._id,
        metadata: {
          chat: String(messagePayload.Chat),
          user: String(socket.user._id),
          text: messagePayload.content,
        },
      });

      const chatHistory = (
        await messageModel
          .find({
            chat: messagePayload.Chat,
          })
          .sort({ createdAt: -1 })
          .limit(20)
          .lean()
      ).reverse();

      const stm = chatHistory.map((item) => {
        return {
          role: item.role,
          parts: [{ text: item.content }],
        };
      });

      const ltm = [
        {
          role: "user",
          parts: [
            {
              text: `
              these are some previous message from chat , use them to generate response
               ${memory.map((item) => item.metadata.text).join("\n")}
              `,
            },
          ],
        },
      ];

      const response = await aiService.generateAIResponse([...ltm, ...stm]);
      const responseMessage = await messageModel.create({
        chat: messagePayload.Chat,
        content: response,
        user: socket.user._id,
        role: "model",
      });

      const responseVectors = await aiService.generateVector(response);
      await createMemory({
        vectors: responseVectors,
        messageId: responseMessage._id,
        metadata: {
          chat: String(messagePayload.Chat), 
          user: String(socket.user._id),
          text: response,
        },
      });

      socket.emit("ai-response", {
        content: response,
        Chat: messagePayload.Chat,
      });
    });
  });
}

module.exports = initsocketServer;
