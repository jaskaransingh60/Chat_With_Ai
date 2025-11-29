require("dotenv").config();
const app = require("./src/app");
const connectDb = require("./src/db/db");
const initsocketServer = require("./src/sockets/socket.server");

const httpServer = require("http").createServer(app);
connectDb();
initsocketServer(httpServer);

httpServer.listen(3000, () => {
  console.log("Server is running port 3000");
});
