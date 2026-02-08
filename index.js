const express = require("express");
const cors = require("cors");
const http = require("http");
const dotenv = require("dotenv");
const connectDB = require("./db/db.connect.js");
const authRoutes = require("./routes/auth.js");
const { Server } = require("socket.io");
const Messages = require("./models/Messages.js");
const User = require("./models/User.model.js");

dotenv.config();

const app = express();
const server = http.createServer(app);

// =====================
// SOCKET.IO SETUP
// =====================
const io = new Server(server, {
  cors: {
    origin: "https://chat-room-frontend-eta.vercel.app",
    methods: ["GET", "POST"],
  },
});


const onlineUsers = new Map();

app.use(cors());
app.use(express.json());

// DB
connectDB();

// Routes
app.use("/auth", authRoutes);

// =====================
// SOCKET LOGIC
// =====================
io.on("connection", (socket) => {
  console.log("User Connected:", socket.id);

  // USER ONLINE
  socket.on("user-online", (email) => {
    if (!email) return;

    if (!onlineUsers.has(email)) {
      onlineUsers.set(email, new Set());
    }

    onlineUsers.get(email).add(socket.id);

    io.emit("online-users", Array.from(onlineUsers.keys()));
  });

  //  TYPING
  socket.on("typing", ({ sender, receiver }) => {
    const sockets = onlineUsers.get(receiver);
    if (sockets) {
      sockets.forEach((id) =>
        io.to(id).emit("typing", { sender })
      );
    }
  });

  socket.on("stop_typing", ({ sender, receiver }) => {
    const sockets = onlineUsers.get(receiver);
    if (sockets) {
      sockets.forEach((id) =>
        io.to(id).emit("stop_typing", { sender })
      );
    }
  });

  //  SEND MESSAGE
  socket.on("send_message", async ({ sender, receiver, message }) => {
    try {
      const isDelivered = onlineUsers.has(receiver);
      const status = isDelivered ? "delivered" : "sent";

      const newMessage = await Messages.create({
        sender,
        receiver,
        message,
        status,
      });

      io.emit("receive_message", newMessage);

      // notify sender about delivery
      if (isDelivered) {
        const senderSockets = onlineUsers.get(sender);
        if (senderSockets) {
          senderSockets.forEach((id) =>
            io.to(id).emit("message_status_update", {
              messageId: newMessage._id,
              status: "delivered",
            })
          );
        }
      }
    } catch (err) {
      console.error("Send message error:", err.message);
    }
  });

  //  MESSAGE SEEN
  socket.on("message_seen", async ({ messageId }) => {
    try {
      const msg = await Messages.findByIdAndUpdate(
        messageId,
        { status: "seen" },
        { new: true }
      );

      if (msg) {
        io.emit("message_status_update", {
          messageId: msg._id,
          status: "seen",
        });
      }
    } catch (err) {
      console.error("Seen update error:", err.message);
    }
  });


  socket.on("user-offline", (email) => {
  if (!email) return;

  const sockets = onlineUsers.get(email);
  if (sockets) {
    sockets.delete(socket.id);

    if (sockets.size === 0) {
      onlineUsers.delete(email);
    }
  }

  io.emit("online-users", Array.from(onlineUsers.keys()));
});

  //  USER OFFLINE
  socket.on("disconnect", () => {
    for (let [email, sockets] of onlineUsers.entries()) {
      sockets.delete(socket.id);

      if (sockets.size === 0) {
        onlineUsers.delete(email);
      }
    }

    io.emit("online-users", Array.from(onlineUsers.keys()));
    console.log("User Disconnected:", socket.id);
  });
});

// =====================
//  MESSAGES API
// =====================
app.get("/messages", async (req, res) => {
  const { sender, receiver } = req.query;

  try {
    const messages = await Messages.find({
      $or: [
        { sender, receiver },
        { sender: receiver, receiver: sender },
      ],
    }).sort({ createdAt: 1 });

    res.json(messages);
  } catch {
    res.status(500).json({ message: "Error Fetching Messages" });
  }
});

// =====================
// USERS API
// =====================
app.get("/users", async (req, res) => {
  const { currentUser } = req.query;

  try {
    const users = await User.find({
      email: { $ne: currentUser },
    });

    res.json(users);
  } catch {
    res.status(500).json({ message: "Error Fetching Users" });
  }
});

// =====================
// START SERVER
// =====================
const PORT = process.env.PORT || 5001;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
